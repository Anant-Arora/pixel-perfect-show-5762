import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  signUp,
  signIn,
  signOut,
  restore,
  invalidate,
  startDemo,
  recovery,
} from "@/services/authentication";
import { getSession } from "@/lib/cashronicle/session";
import { verifyRoute } from "@/components/cashronicle/require-session";
import { apiRequest } from "@/lib/api";

const mock = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  getSession: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  rpc: vi.fn(),
  mfa: { challengeAndVerify: vi.fn() },
}));
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: mock, rpc: mock.rpc },
  demoMode: false,
  storageKey: "test-auth",
}));
function account(id: string) {
  const user = {
    id,
    email: id + "@example.invalid",
    email_confirmed_at: "verified",
    user_metadata: { display_name: id },
  };
  const session = { user, access_token: "synthetic" };
  mock.getSession.mockResolvedValue({ data: { session } });
  mock.getUser.mockResolvedValue({ data: { user } });
  mock.rpc.mockResolvedValue({ data: true });
  mock.signInWithPassword.mockResolvedValue({ data: { user, session } });
  return user;
}
beforeEach(() => {
  vi.clearAllMocks();
  invalidate();
  account("a");
  mock.signOut.mockResolvedValue({ error: null });
});
describe("Supabase adapter with synthetic provider", () => {
  it("waits for email confirmation without publishing a user", async () => {
    mock.signUp.mockResolvedValue({ data: { session: null } });
    expect(await signUp("Test", "a@example.invalid", "synthetic")).toBeNull();
    expect(getSession()).toBeNull();
    expect(mock.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ email: "a@example.invalid", password: "synthetic" }),
    );
  });
  it("verifies login, clears private caches and revokes on logout", async () => {
    expect(await signIn("a@example.invalid", "synthetic")).toBe(true);
    expect(getSession()?.id).toBe("a");
    localStorage.setItem("cr-settings", "private");
    sessionStorage.setItem("cr-pending-question", "private");
    await signOut();
    expect(mock.signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(getSession()).toBeNull();
    expect(localStorage.getItem("cr-settings")).toBeNull();
    expect(sessionStorage.getItem("cr-pending-question")).toBeNull();
  });
  it("rejects revoked sessions even with cached credentials", async () => {
    mock.rpc.mockResolvedValue({ data: false });
    await expect(verifyRoute()).rejects.toMatchObject({ options: { to: "/login" } });
  });
  it("fails closed on provider failure and ignores demo startup", async () => {
    mock.getUser.mockRejectedValueOnce(new Error("offline"));
    expect(await restore()).toBeNull();
    startDemo();
    expect(getSession()).toBeNull();
  });
  it("discards stale identities after logout", async () => {
    const restoring = restore();
    invalidate();
    await restoring;
    expect(getSession()).toBeNull();
  });
  it("isolates accounts and refuses a token belonging to another subject", async () => {
    await restore();
    localStorage.setItem("cr-chat-feedback", "private");
    account("b");
    await expect(apiRequest("/privacy/export")).rejects.toThrow("not signed in");
    await restore();
    expect(getSession()?.id).toBe("b");
    expect(localStorage.getItem("cr-chat-feedback")).toBeNull();
  });
  it("requests recovery via the same browser callback", async () => {
    mock.resetPasswordForEmail.mockResolvedValue({ error: null });
    await recovery("a@example.invalid");
    expect(mock.resetPasswordForEmail).toHaveBeenCalledWith("a@example.invalid", {
      redirectTo: location.origin + "/login?reset=1",
    });
  });
  it("denies access after an unsuccessful second factor", async () => {
    const user = {
      ...account("a"),
      factors: [{ id: "factor", status: "verified", factor_type: "totp" }],
    };
    mock.signInWithPassword.mockResolvedValue({ data: { user, session: { user } } });
    const prompt = vi.spyOn(window, "prompt").mockReturnValue("000000");
    mock.mfa.challengeAndVerify.mockResolvedValue({ error: new Error("invalid") });
    expect(await signIn(user.email, "synthetic")).toBe(false);
    expect(getSession()).toBeNull();
    prompt.mockRestore();
  });
});

it("leaves multipart boundaries to the browser and rejects unsafe ledger integers", async () => {
  await signIn("a@example.invalid", "synthetic");
  const form = new FormData();
  form.append("file", new File(["Date,Amount"], "statement.csv"));
  const mocked = vi.mocked(fetch);
  mocked.mockResolvedValueOnce(new Response("{}"));
  await apiRequest("/v1/accounts/a/imports/preview", { method: "POST", body: form });
  const request = mocked.mock.calls.at(-1)?.[1];
  expect(new Headers(request?.headers).has("Content-Type")).toBe(false);
  mocked.mockResolvedValueOnce(new Response('{"minor":9007199254740993}'));
  await expect(apiRequest("/v1/accounts/a/summary")).rejects.toThrow();
});
