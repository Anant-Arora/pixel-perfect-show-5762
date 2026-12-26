import "@testing-library/jest-dom/vitest";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Override even developer-local settings before importing the route tree.
import { vi } from "vitest";
vi.stubEnv("VITE_API_URL", "http://127.0.0.1:8000");
vi.stubEnv("VITE_SUPABASE_URL", "http://127.0.0.1:54321");
vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "synthetic-test-key");
vi.stubGlobal(
  "fetch",
  vi.fn(async () => {
    throw new Error("Unexpected network request in unit test");
  }),
);
