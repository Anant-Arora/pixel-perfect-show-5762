import { allowedSession, authLink } from "./security";
import { createClient } from "@supabase/supabase-js";
import * as vault from "expo-secure-store";
import Constants from "expo-constants";
import { getNetworkStateAsync } from "expo-network";
import type { Adapter, Auth } from "./contracts";
import { explain, verify, today } from "./core";
const cfg = Constants.expoConfig!.extra!;
if (
  cfg.variant === "demo" ||
  !cfg.api?.startsWith("https://") ||
  !cfg.url?.startsWith("https://") ||
  !cfg.key?.startsWith("sb_publishable_")
)
  throw Error("Invalid connected configuration");
const storageKey = "cash-session";
const storage = {
  getItem: (key: string) => vault.getItemAsync(key),
  setItem: (key: string, v: string) => vault.setItemAsync(key, v),
  removeItem: (key: string) => vault.deleteItemAsync(key),
};
const db = createClient(cfg.url, cfg.key, {
  auth: {
    storageKey,
    storage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: "pkce",
    debug: false,
  },
});
const auth = db.auth;
let invalidate = () => {};
let owner = "",
  factorId = "",
  generation = 0;
function guard(error: unknown) {
  if (error)
    throw Error("Unable to verify. Check your connection, credentials and email confirmation.");
}
async function restore() {
  const current = ++generation;
  owner = "";
  const {
    data: { session },
    error,
  } = await auth.getSession();
  guard(error);
  if (!session) return null;
  const {
    data: { user },
    error: e,
  } = await auth.getUser(session.access_token);
  guard(e);
  if (!user?.email_confirmed_at || user.id !== session.user.id)
    throw Error("Verify your email first.");
  const level = await auth.mfa.getAuthenticatorAssuranceLevel();
  guard(level.error);
  if (level.data?.nextLevel === "aal2" && level.data.currentLevel !== "aal2") {
    const result = await auth.mfa.listFactors();
    factorId = result.data?.totp[0]?.id || "";
    throw Error("Enter your authenticator code.");
  }
  const active = await db.rpc("active_session");
  if (
    active.error ||
    !allowedSession(session.user.id, user.id, user.email_confirmed_at, active.data)
  )
    throw Error(explain(401));
  const profile = await db
    .from("profiles")
    .select("display_name,currency")
    .eq("id", user.id)
    .maybeSingle();
  guard(profile.error);
  const zone = await storage.getItem("zone-" + user.id);
  verify(current === generation);
  owner = user.id;
  return {
    id: owner,
    name: profile.data?.display_name || "Member",
    currency: profile.data?.currency || "INR",
    zone: zone || "Asia/Kolkata",
  };
}
const redirect = cfg.id + "://auth/";
const identity: Auth = {
  restore,
  expired(fn) {
    invalidate = fn;
  },
  async login(email, password) {
    guard((await auth.signInWithPassword({ email: email.trim(), password })).error);
    return restore();
  },
  async register(email, password) {
    guard(
      (
        await auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirect + "verify" },
        })
      ).error,
    );
  },
  async recover(email) {
    guard(
      (await auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect + "recover" })).error,
    );
  },
  async link(url) {
    const { code, recovery } = authLink(url, redirect);
    const result = await auth.exchangeCodeForSession(code);
    guard(result.error);
    return recovery ? "recovery" : "verified";
  },
  async reset(password) {
    guard((await auth.updateUser({ password })).error);
    await identity.logout();
  },
  async factor(code) {
    guard((await auth.mfa.challengeAndVerify({ factorId, code })).error);
    return restore();
  },
  async logout() {
    generation++;
    owner = "";
    factorId = "";
    try {
      await auth.signOut({ scope: "local" });
    } finally {
      await Promise.all(
        [storageKey, storageKey + "-code-verifier", storageKey + "-user"].map(storage.removeItem),
      );
    }
  },
  async profile(name, currency, zone) {
    today(zone);
    const id = owner;
    guard(
      (
        await db
          .from("profiles")
          .upsert({ id, currency, display_name: name.trim(), onboarding_done: true })
      ).error,
    );
    await storage.setItem("zone-" + id, zone);
  },
  refresh(on) {
    if (on) void auth.startAutoRefresh();
    else void auth.stopAutoRefresh();
  },
};
export const adapter: Adapter = {
  demo: false,
  auth: identity,
  async api<T>(
    path: string,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
    progress?: (percent: number) => void,
  ) {
    const id = owner,
      g = generation;
    const {
      data: { session },
    } = await auth.getSession();
    if (!id || session?.user.id !== id || g !== generation) throw Error(explain(401));
    if ((await getNetworkStateAsync()).isConnected === false)
      throw Error("Offline. Reconnect and retry. No changes queued.");
    const form = body instanceof FormData;
    const opts = {
      method,
      signal,
      headers: {
        Authorization: "Bearer " + session.access_token,
        ...(form ? {} : { "Content-Type": "application/json" }),
      },
      body: form ? body : JSON.stringify(body),
    };
    const send = () =>
      form
        ? upload(cfg.api + path, body, opts.headers.Authorization, signal, progress)
        : fetch(cfg.api + path, opts);
    let r: Pick<Response, "status" | "ok" | "text">;
    try {
      r = await send();
    } catch {
      if (method !== "GET" || signal?.aborted)
        throw Error("Connection interrupted. Check the latest state before retrying.");
      r = await send();
    }
    if (r.status === 401 && g === generation) {
      invalidate();
      owner = "";
      generation++;
    }
    if (!r.ok) throw Error(explain(r.status));
    const data =
      r.status === 204
        ? null
        : JSON.parse(await r.text(), (_, v) => {
            if (typeof v === "number" && Number.isInteger(v)) verify(Number.isSafeInteger(v));
            return v;
          });
    verify(generation === g && owner === id);
    return data as T;
  },
};

function upload(
  url: string,
  body: FormData,
  authorization: string,
  signal?: AbortSignal,
  progress?: (n: number) => void,
) {
  return new Promise<Pick<Response, "status" | "ok" | "text">>((resolve, reject) => {
    const xhr = new XMLHttpRequest(),
      abort = () => xhr.abort();
    if (signal?.aborted) {
      reject(Error("Cancelled"));
      return;
    }
    signal?.addEventListener("abort", abort);
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", authorization);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total) progress?.(Math.floor((100 * e.loaded) / e.total));
    };
    xhr.onload = () =>
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        text: async () => xhr.responseText,
      });
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(Error("Upload interrupted"));
    xhr.onloadend = () => signal?.removeEventListener("abort", abort);
    xhr.send(body);
  });
}
