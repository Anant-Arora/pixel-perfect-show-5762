import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { it, expect, vi, afterEach } from "vitest";
import { ForecastPanel, Results, type Result } from "@/components/cashronicle/forecast/view";
const mock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiRequest: mock }));
afterEach(() => {
  cleanup();
  mock.mockReset();
});
const fmt = (n: number | null) => String(n);
const props = {
  owner: "A",
  account: "bank",
  currency: "INR",
  revision: 2,
  end: "2025-01-01",
  fmt,
  hidden: false,
};
const r: Result = {
  ...props,
  ledger_revision: 2,
  known: "2025-01-02",
  version: "v",
  horizon: 7,
  days: 90,
  status: "baseline",
  reasons: [],
  start: "2024-10-04",
  observed_spend: 42,
  confirmed: 10,
  samples: 84,
  expected: { net: 5 },
  bands: {
    net: {
      method: "joint",
      raw: 15,
      adjustment: -10,
      median: 5,
      seasonal: 8,
      low: 1,
      high: 8,
      floor: 0,
      ceiling: 12,
      coverage: 0.8,
    },
  },
  evidence: { spend_30_mean: 5, spend_7_mean: 2 },
  categories: {},
  accuracy: {},
  risks: { deficit: 0.25 },
  trajectory: [
    { day: "2025-01-02", due: 10, mean_close: 20, low: 10, high: 30 },
    { day: "2025-01-03", due: 0, mean_close: 25, low: 14, high: 35 },
  ],
};
function mount(hidden = false) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ForecastPanel {...props} hidden={hidden} />
    </QueryClientProvider>,
  );
}
it("distinguishes ranges, scenario dates and arithmetic", () => {
  render(<Results r={r} fmt={fmt} />);
  expect(screen.getByRole("img")).toBeTruthy();
  fireEvent.change(screen.getByRole("slider"), { target: { value: "1" } });
  expect(screen.getByText(/2025-01-03 · 25/)).toBeTruthy();
  expect(screen.getByText(/Base 15 .* -10/)).toBeTruthy();
  expect(screen.getByText("25.0%")).toBeTruthy();
});
it("rejects another owner's output and retries, then switches horizon", async () => {
  mock
    .mockResolvedValueOnce({ ...r, owner: "B" })
    .mockResolvedValueOnce(r)
    .mockResolvedValueOnce({
      ...r,
      horizon: 30,
      samples: 0,
      status: "insufficient",
      reasons: ["More data required"],
    });
  mount();
  fireEvent.click(screen.getByText("Explore outlook"));
  await screen.findByText(/Snapshot changed/);
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByRole("img");
  fireEvent.click(screen.getByText("30 days"));
  await screen.findByText("More data required");
  expect(screen.queryByRole("img")).toBeNull();
});
it("avoids requesting hidden amounts", () => {
  mount(true);
  expect(mock).not.toHaveBeenCalled();
  expect(screen.queryByText("Explore outlook")).toBeNull();
});
