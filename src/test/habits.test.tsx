import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NudgeApiPage } from "@/components/cashronicle/api-pages/nudge-api-page";
const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiRequest: api }));
afterEach(() => {
  cleanup();
  api.mockReset();
});
function mount(permissions: Record<string, boolean> = {}) {
  api.mockImplementation(async (path: string) => {
    if (path.startsWith("/v1/accounts?"))
      return [{ id: "a", label: "Current", zone: "UTC", revision: 7, currency: "INR", scale: 2 }];
    if (path.startsWith("/privacy/")) return { permissions, policy_version: "2026-12-26" };
    if (path.endsWith("/journal")) return {};
    if (path.includes("/purchases"))
      return [{ id: "t", merchant: "Shop", minor: 20, txn_date: "2026-09-01" }];
    return {};
  });
  render(<NudgeApiPage />);
}
it("keeps journal and analytics off by default", async () => {
  mount();
  await screen.findByLabelText("Purchase amount");
  fireEvent.click(screen.getByRole("button", { name: "Journal" }));
  expect(await screen.findByText(/Requires journal/)).toBeVisible();
  expect(api.mock.calls.every(([path]) => !path.includes("/behaviour"))).toBe(true);
});
it("keeps financial arithmetic available without external AI", async () => {
  mount();
  fireEvent.change(await screen.findByLabelText("Purchase amount"), { target: { value: "2.01" } });
  fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Food" } });
  api.mockRejectedValueOnce(Error("Refresh account."));
  fireEvent.click(screen.getByRole("button", { name: "Compare timing" }));
  expect(await screen.findByText("Refresh account.")).toBeVisible();
  expect(api.mock.calls.at(-1)?.[1].body).toContain('"amount":201');
});
it("saves voluntary notes separately from habit labels", async () => {
  mount({ journal: true });
  fireEvent.click(await screen.findByRole("button", { name: "Journal" }));
  fireEvent.change(await screen.findByLabelText("Notes"), { target: { value: "synthetic note" } });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      "/v1/accounts/a/behaviour/journal/t",
      expect.objectContaining({ method: "PUT" }),
    ),
  );
  expect(api.mock.calls.every(([path]) => !path.includes("/summary"))).toBe(true);
});
