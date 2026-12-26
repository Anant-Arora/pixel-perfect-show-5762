import { it, expect, vi } from "vitest";
import { render, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/lib/cashronicle/auth-provider";
import { restore, invalidate, publish } from "@/services/authentication";
const provider = vi.hoisted(() => {
  const session = {
    user: {
      id: "a",
      email: "a@example.invalid",
      email_confirmed_at: "verified",
      user_metadata: {},
    },
  };
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: session }),
      onAuthStateChange: (cb: (event: string, s: typeof session) => void) => {
        cb("INITIAL_SESSION", session);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    rpc: async () => ({ data: true }),
  };
});
vi.mock("@/lib/supabase", () => ({ supabase: provider, demoMode: false, storageKey: "test" }));
it("preserves the pending initial route verification and clears all financial queries across users and logout", async () => {
  const cache = new QueryClient();
  const pending = restore();
  const view = render(
    <QueryClientProvider client={cache}>
      <AuthProvider>Children</AuthProvider>
    </QueryClientProvider>,
  );
  await act(async () => {
    expect((await pending)?.id).toBe("a");
  });
  cache.setQueryData(["ledger", "a"], { private: true });
  act(() => {
    publish({ id: "b", name: "Test", email: "b@example.invalid" });
  });
  await waitFor(() => expect(cache.getQueryData(["ledger", "a"])).toBeUndefined());
  cache.setQueryData(["dashboard", "b"], { hidden: true });
  act(() => invalidate());
  expect(cache.getQueryCache().getAll()).toHaveLength(0);
  view.unmount();
});
