import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).toBe("/");
    expect(router.matchRoutes("/login").at(-1)?.routeId).toBe("/login");
    expect(router.matchRoutes("/home").at(-1)?.routeId).toBe("/_protected/home");
  });
});

import { requireSession } from "@/components/cashronicle/require-session";
import { setSession } from "@/lib/cashronicle/session";

it("redirects a signed-out visitor to login", () => {
  expect(requireSession).toThrow(
    expect.objectContaining({ options: expect.objectContaining({ to: "/login" }) }),
  );
});
it("allows a synthetic signed-in session through the route guard", () => {
  setSession({ id: "fixture", name: "Demo", email: "fixture@example.invalid" });
  try {
    expect(requireSession).not.toThrow();
  } finally {
    setSession(null);
  }
});
