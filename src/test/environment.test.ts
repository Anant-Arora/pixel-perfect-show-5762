import { expect, it, vi } from "vitest";

it("initialises the API client with offline settings", async () => {
  expect(import.meta.env["VITE_SUPABASE_URL"]).toBe("http://127.0.0.1:54321");
  expect(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]).toBe("synthetic-test-key");
  expect((await import("@/lib/api")).getAccessToken).toBeTypeOf("function");
  expect(fetch).not.toHaveBeenCalled();
});

it("rejects a missing API URL before issuing requests", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_API_URL", "");
  try {
    await expect(import("@/lib/api")).rejects.toThrow("VITE_API_URL is missing");
  } finally {
    vi.stubEnv("VITE_API_URL", "http://127.0.0.1:8000");
    vi.resetModules();
  }
});
