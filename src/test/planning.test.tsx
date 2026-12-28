import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { it, expect, vi, afterEach } from "vitest";
import { Planner } from "@/components/cashronicle/planning/view";
const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiRequest: request }));
afterEach(() => {
  cleanup();
  request.mockReset();
});
function mount() {
  request.mockResolvedValueOnce({
    day: "2026-12-31",
    goals: [],
    history: [],
    saved: [],
    revision: 1,
    twin: 2,
    scale: 2,
    currency: "USD",
    opening: 20000,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Planner account="a" owner="x" revision={1} fmt={String} />
    </QueryClientProvider>,
  );
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Explore scenarios" }));
}
it("limits sampling, labels controls and duplicates independently", async () => {
  mount();
  fireEvent.click(await screen.findByText("Add event"));
  expect((screen.getByLabelText("Joint draws") as HTMLSelectElement).disabled).toBe(true);
  expect((screen.getByLabelText("Start") as HTMLInputElement).value).toBe("2027-01-01");
  fireEvent.change(screen.getByLabelText("Event amount"), { target: { value: "34.57" } });
  fireEvent.click(screen.getByText("Duplicate option"));
  fireEvent.change(screen.getAllByLabelText("Event amount")[1]!, { target: { value: "100" } });
  expect((screen.getAllByLabelText("Event amount")[0] as HTMLInputElement).value).toBe("34.57");
  fireEvent.click(screen.getByText("Close studio"));
  expect(screen.queryByText("Add goal")).toBeNull();
});
it("submits exact minor units with an account revision and surfaces conflicts", async () => {
  mount();
  request.mockRejectedValue(new Error("Refresh the planning workspace."));
  fireEvent.click(await screen.findByText("Add goal"));
  fireEvent.change(screen.getByLabelText("Goal name"), { target: { value: "Study" } });
  fireEvent.change(screen.getByLabelText("Target"), { target: { value: "20.99" } });
  fireEvent.click(screen.getByText("Funding rules"));
  fireEvent.click(screen.getByText("Save goal"));
  expect(await screen.findByText("Refresh the planning workspace.")).toBeTruthy();
  const call = request.mock.calls.find((c) => c[1].method === "PUT")!;
  expect(call[0]).toBe("/v1/accounts/a/planning");
  expect(JSON.parse(call[1].body)).toMatchObject({
    action: "goal",
    revision: 1,
    twin: 2,
    goal: { name: "Study", target: 2099 },
  });
});
