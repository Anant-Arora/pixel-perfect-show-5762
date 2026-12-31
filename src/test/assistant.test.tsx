import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AskApiPage } from "@/components/cashronicle/api-pages/ask-api-page";
import { defaults } from "@/components/cashronicle/ledger/model";
const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiRequest: api }));
afterEach(() => {
  cleanup();
  api.mockReset();
});
const account = { id: "a", label: "Current", currency: "INR", scale: 2, revision: 7, zone: "UTC" };
const reply = {
  answer: "Verified spending",
  coverage: "complete",
  currency: "INR",
  scale: 2,
  status: "ok",
  thread: null,
  plan: {
    account_id: "a",
    starts: "2026-12-01",
    ends: "2026-12-31",
    revision: 7,
    intent: "spend",
    offset: 0,
  },
  method: "Posted debits",
  source: "P03",
  more: false,
  evidence: ["transaction/xyz"],
  facts: [{ label: "spend", unit: "money", value: 1234, detail: "", source: "ledger" }],
};
async function mount(data: unknown) {
  api
    .mockResolvedValueOnce([account, { ...account, id: "b", label: "Other" }])
    .mockResolvedValue(data);
  render(<AskApiPage p={defaults} />);
  fireEvent.click(await screen.findByText(/Iss hafte/));
}
it("renders evidence and resets the conversation on account changes", async () => {
  await mount(reply);
  expect(await screen.findByText("INR 12.34")).toBeVisible();
  expect(JSON.parse(api.mock.calls[1]![1].body)).toMatchObject({
    account_id: "a",
    remember: false,
  });
  fireEvent.click(screen.getByText(/How calculated/));
  expect(screen.getByText("Posted debits")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Ledger account"), { target: { value: "b" } });
  expect(screen.queryByText("Verified spending")).toBeNull();
});
it.each([
  { ...reply, evidence: [] },
  { ...reply, plan: { ...reply.plan, revision: 6 } },
  { ...reply, currency: "USD" },
  { ...reply, plan: { ...reply.plan, account_id: "b" } },
])("rejects invalid evidence %#", async (data) => {
  await mount(data);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("Verified spending")).toBeNull();
});
it("stops without rendering pending replies", async () => {
  await mount(new Promise(() => {}));
  fireEvent.click(await screen.findByText("Stop"));
  expect(screen.queryByText("Verified spending")).toBeNull();
});
