import { fireEvent, render, screen, waitFor, within, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { AppShell } from "@/components/cashronicle/app-shell";
import {
  defaults,
  minor,
  money,
  period,
  check,
  type Account,
  type Report,
} from "@/components/cashronicle/ledger/model";
import { validate } from "@/services/ledger-upload";
const f = vi.hoisted(() => ({ request: vi.fn(), save: vi.fn(), prefs: vi.fn(), logout: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiRequest: f.request }));
vi.mock("@/lib/cashronicle/auth-context", () => ({
  useCashronicleAuth: () => ({
    user: { id: "owner", name: "Member" },
    signOut: f.logout,
    isDemo: false,
  }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      upsert: f.save,
      select: () => ({ eq: () => ({ abortSignal: () => ({ maybeSingle: f.prefs }) }) }),
    }),
  },
}));
const a: Account = {
  id: "a",
  label: "Current",
  scale: 2,
  currency: "INR",
  zone: "Asia/Kolkata",
  revision: 1,
};
const b = { ...a, id: "b", label: "Savings", currency: "USD" };
const amounts = {
  count: 1050,
  income: 100000,
  gross: 30200,
  refunds: 200,
  expenditure: 30000,
  savings: 70000,
  net: 70000,
  internal: 0,
  unresolved_transfers: 0,
};
function report(ac: Account, r = period(ac, "Month")) {
  return {
    ...r,
    revision: ac.revision,
    account_id: ac.id,
    currency: ac.currency,
    scale: 2,
    totals: amounts,
    categories: { Food: 30200 },
    merchants: { Cafe: 30200 },
    merchant_details: {
      Cafe: { count: 3, monthly: { "2026-01": 30200 }, categories: { Food: 30200 } },
    },
    category_months: { Food: { "2026-01": 30200 } },
    coverage: "complete",
    opening: 5000,
    closing: 75000,
    balance_coverage: true,
    covered_days: 31,
    velocity_ratio: [30000, 31],
    aggregates: { [r.starts]: amounts, [r.starts.slice(0, 7)]: amounts },
    budgets: {
      [r.starts.slice(0, 7)]: { complete: true, spent: 30000, remaining: 20000, budget: 50000 },
    },
    candidates: [
      {
        merchant: "Cafe",
        cadence: "weekly",
        typical_minor: 10000,
        variable: false,
        possible_missed: false,
        evidence: [r.starts],
        next_expected: r.ends,
        price_change_minor: 50,
        limitation: "Timing only",
      },
    ],
  } as Report;
}
let empty = false,
  duplicate = false,
  account = a;
const preview = {
  id: "import",
  revision: 1,
  ...period(a, "Month"),
  quality: { counts: { ready: 1, review: 1 }, credit_minor: 0, debit_minor: 100, net_minor: -100 },
  rows: [
    { line: 2, status: "ready", minor: 100 },
    { line: 3, status: "review", minor: 150 },
    { line: 4, status: "quarantine", error: "out_of_period" },
  ],
  overlap: true,
};
async function respond(url: string, options: RequestInit = {}) {
  const u = new URL(url, "https://example.invalid"),
    path = u.pathname,
    q = u.searchParams;
  const ac = path.includes("/b/") ? b : account;
  if (path === "/v1/accounts") return empty ? [] : [account, b];
  if (path.endsWith("/summary"))
    return report(ac, { starts: q.get("starts")!, ends: q.get("ends")! });
  if (path.endsWith("/preview"))
    return { ...preview, receipt: duplicate ? { rows_accepted: 1 } : null };
  if (path.endsWith("/confirm")) {
    account = { ...a, revision: 2 };
    return {
      rows_accepted: 2,
      rows_rejected: 1,
      period_start: preview.starts,
      period_end: preview.ends,
    };
  }
  if (path.endsWith("/merchants")) return { catalogue: { Cafe: ["Food", "Cafe"] }, custom: [] };
  if (path.endsWith("/categories")) return ["Food", "Travel"];
  if (path.endsWith("/history")) return { items: [], revision: ac.revision };
  if (options.method === "PUT" || options.method === "POST") {
    account = { ...a, revision: 2 };
    return { revision: 2 };
  }
  if (path.endsWith("/transactions"))
    return {
      currency: ac.currency,
      revision: ac.revision,
      items: Array.from({ length: Number(q.get("limit")) }, (_, i) => ({
        id: String(i),
        txn_date: q.get("starts"),
        direction: "debit",
        transaction_type: "expense",
        minor: 100,
        category: "Food",
        merchant: "Shop " + (Number(q.get("offset")) + i),
        classification: { source: "rule" },
        source_row: i,
        upload_id: "xyz",
      })),
    };
  return [];
}
function start(initial = "Overview") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <AppShell initial={initial} />
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  empty = false;
  duplicate = false;
  account = a;
  vi.resetAllMocks();
  f.prefs.mockResolvedValue({ data: null });
  f.save.mockResolvedValue({ error: null });
  f.request.mockImplementation(respond);
});
afterEach(cleanup);
const click = (n: string) => fireEvent.click(screen.getByRole("button", { name: n }));
const nav = (n: string) => fireEvent.click(within(screen.getByLabelText("Workspace")).getByText(n));
const change = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
it("formats integer minor units across scales and masks values", () => {
  expect(money(a, defaults)(-1)).toBe("-₹0.01");
  expect(money({ ...a, currency: "JPY", scale: 0 }, defaults)(42)).toMatch(/42$/);
  expect(money({ ...a, currency: "KWD", scale: 3 }, defaults)(1234)).toContain("1.234");
  expect(money(a, { ...defaults, hidden: true })(999)).toBe("••••");
  expect(money(a, defaults)(null)).toBe("Unavailable");
  expect(minor("1.02", 2)).toBe(102);
  expect(() => minor("4.321", 2)).toThrow();
  expect(() => money(a, defaults)(Number.MAX_SAFE_INTEGER + 1)).toThrow();
});
it("honours account-local month boundaries and rejects mismatched ledger data", () => {
  expect(period(a, "Month", new Date("2026-01-31T20:00Z")).starts).toBe("2026-02-01");
  const r = report(a);
  expect(check(r, a, r)).toBe(r);
  for (const diff of [
    { revision: 2 },
    { account_id: "b" },
    { currency: "JPY" },
    { categories: {} },
    { closing: 74999 },
    { totals: { ...amounts, net: 100 } },
  ])
    expect(() => check({ ...r, ...diff }, a, r)).toThrow();
});
it("shows the empty account workflow and refuses invalid files", async () => {
  empty = true;
  start();
  expect(await screen.findByText("Create account")).toBeVisible();
  expect(() => validate(new File(["x"], "x.pdf"))).toThrow();
  expect(() => validate(new File([], "x.csv"))).toThrow();
});
it("retries failures, scopes queries to account and period, and uses aggregate amounts", async () => {
  f.request.mockRejectedValueOnce(Error("Offline"));
  const client = start();
  await screen.findByText("Offline");
  click("Retry");
  await screen.findByText("₹1,000.00", { selector: "strong" });
  change("Account", "b");
  await screen.findByText("$1,000.00", { selector: "strong" });
  change("Period", "Year");
  await waitFor(() =>
    expect(
      f.request.mock.calls.some(
        ([path]) =>
          path.includes("/b/summary") && path.includes("-01-01") && path.includes("-12-31"),
      ),
    ).toBe(true),
  );
  expect(
    client
      .getQueryCache()
      .getAll()
      .some((q) => q.queryKey.includes("owner") && q.queryKey.includes("b")),
  ).toBe(true);
});
it("paginates on the server, inspects posting provenance and refreshes a correction", async () => {
  start("Transactions");
  await screen.findByText("Shop 0");
  click("Next");
  fireEvent.click(await screen.findByText("Shop 25"));
  await screen.findByText("No edits recorded.");
  change("Correct category", "Travel");
  click("Save correction");
  await screen.findByText(/Revision 2/);
  expect(
    f.request.mock.calls.some(([, o]) => o.method === "PUT" && o.body.includes("Travel")),
  ).toBe(true);
});
it("opens the mobile menu, restores keyboard dismissal and displays recurring evidence", async () => {
  start();
  await screen.findByText("Net cash flow");
  click("More");
  expect(screen.getByText("More")).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(screen.getByText("More"), { key: "Escape" });
  expect(screen.getByText("More")).toHaveAttribute("aria-expanded", "false");
  nav("Recurring");
  await screen.findByText(/Timing only/);
  click(period(a, "Month").starts);
  await screen.findByText("Shop 0");
  expect(f.request.mock.calls.some(([path]) => path.includes("merchant=Cafe"))).toBe(true);
});
it("stores preferences only on the owner profile and resets them", async () => {
  start("Customise");
  await screen.findByText("Save preferences");
  fireEvent.click(screen.getByLabelText("Dark theme"));
  click("Save preferences");
  await waitFor(() =>
    expect(f.save).toHaveBeenCalledWith({ id: "owner", dashboard: { ...defaults, dark: true } }),
  );
  click("Reset layout & preferences");
  await waitFor(() =>
    expect(f.save).toHaveBeenLastCalledWith({ id: "owner", dashboard: defaults }),
  );
});
it("renders trends, merchant evidence, daily drill down and budget settings", async () => {
  start("Spending");
  await screen.findByText("Purchase calendar");
  for (const mode of [
    "Monthly",
    "Weekly",
    "Cumulative",
    "Daily pace",
    "Savings",
    "Net flow",
    "Daily spend",
  ])
    change("Chart metric", mode);
  change("Category trend", "Food");
  nav("Merchants");
  await screen.findByText(/3 purchases/);
  nav("Budgets");
  change("Monthly limit · INR", "500");
  click("Save limit");
  await waitFor(() =>
    expect(f.save).toHaveBeenCalledWith({
      id: "owner",
      dashboard: { ...defaults, budgets: { a: 50000 } },
    }),
  );
});
async function upload() {
  start("Import");
  const input = await screen.findByLabelText("Statement CSV");
  fireEvent.change(input, { target: { files: [new File(["data"], "invalid.txt")] } });
  await screen.findByText(/non-empty CSV/);
  fireEvent.change(input, { target: { files: [new File(["data"], "synthetic.csv")] } });
  click("Preview statement");
}
it("keeps ambiguous rows only after review and refreshes the published revision", async () => {
  await upload();
  await screen.findByText(/Check rows outside/);
  fireEvent.click(screen.getByLabelText("Keep #3"));
  click("Confirm import");
  await screen.findByText(/Import confirmed/);
  await screen.findByText(/Revision 2/);
  expect(
    f.request.mock.calls.some(
      ([path, o]) => path.endsWith("/confirm") && JSON.parse(o.body).keep[0] === 3,
    ),
  ).toBe(true);
});
it("never republishes an already imported file", async () => {
  duplicate = true;
  await upload();
  await screen.findByText(/Already imported/);
  expect(screen.queryByText("Confirm import")).toBeNull();
});

it("records a manual entry with retry identity and refreshes the account", async () => {
  start("Transactions");
  await screen.findByText("Manual entry");
  click("Manual entry");
  change("Date", period(a, "Month").starts);
  change("Amount", "123.40");
  change("Description", "Transport");
  click("Record transaction");
  await screen.findByText(/Revision 2/);
  const call = f.request.mock.calls.find(
    ([path, o]) => path.endsWith("/transactions") && o.method === "POST",
  );
  expect(JSON.parse(call![1].body)).toMatchObject({
    amount: "123.40",
    direction: "debit",
    key: expect.any(String),
  });
});
it("distinguishes an incomplete recap and applies privacy to currency text", async () => {
  f.request.mockImplementation(async (url: string, options: RequestInit) => {
    const result = await respond(url, options);
    return url.includes("/summary")
      ? { ...result, coverage: "incomplete", velocity_ratio: null }
      : result;
  });
  start("Annual recap");
  await screen.findByText(/Incomplete year/);
  click("Hide amounts");
  await waitFor(() => expect(screen.queryByText("₹1,000.00", { selector: "strong" })).toBeNull());
  expect(screen.getAllByText("••••").length).toBeGreaterThan(3);
});

function twinReply(path: string) {
  const q = new URL(path, "https://fixture.invalid").searchParams;
  const starts = q.get("starts"),
    ends = q.get("ends");
  const point = {
    net_worth: 82123,
    liquidity: 50000,
    assets: 85000,
    debt: 2877,
    liquid: 60000,
    reserved: 10000,
    income: 0,
    spending: 0,
    opening: 60000,
    closing: 60000,
    postings: 0,
    cash_flow: 0,
    scheduled: 0,
  };
  return {
    owner: "owner",
    known: "2026-03-01T12:00:00Z",
    version: "twin/1.0",
    currency: "INR",
    scale: 2,
    starts,
    ends,
    revision: 2,
    history: [
      { ...point, day: starts },
      { ...point, day: ends },
    ],
    evidence: [],
    scheduled: [],
    positions: [],
    period: { savings: 0, external: 0 },
    indicators: {},
    imports: [],
    events: [],
    corrections: [],
    candidates: [],
    changes: {},
    quality: { missing: [], reasons: [], scope_confirmed: true, minimum_liquidity: 50000 },
  };
}

it("shows verified wealth and daily evidence and locks edits in as-known mode", async () => {
  f.request.mockImplementation(async (path: string) => twinReply(path));
  start("Financial twin");
  expect(await screen.findByText("₹821.23")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("History series"), { target: { value: "net_worth" } });
  expect(screen.getAllByText("₹821.23")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText(/As known/), { target: { value: "2025-12-01T09:00" } });
  await screen.findByText(/As known .*UTC/);
  expect(screen.queryByText("Add record")).toBeNull();
  expect(f.request.mock.calls.at(-1)?.[0]).toContain("known=");
});

it("suppresses the twin before any financial query when amounts are private", async () => {
  f.prefs.mockResolvedValue({ data: { dashboard: { ...defaults, hidden: true } } });
  start("Financial twin");
  await screen.findByText(/Amounts are hidden/);
  expect(f.request).not.toHaveBeenCalled();
});

it("rejects a cross-owner financial state", async () => {
  f.request.mockImplementation(async (path: string) => ({ ...twinReply(path), owner: "foreign" }));
  start("Financial twin");
  await screen.findByText(/did not reconcile/);
  expect(screen.queryByText("₹821.23")).toBeNull();
});

it("rejects a balance that cannot be reconstructed", async () => {
  f.request.mockImplementation(async (path: string) => {
    const s = twinReply(path);
    s.history[0]!.liquidity++;
    return s;
  });
  start("Financial twin");
  await screen.findByText(/did not reconcile/);
});

it("can recover from an unavailable twin", async () => {
  f.request
    .mockRejectedValueOnce(new Error("Offline"))
    .mockImplementation(async (path: string) => twinReply(path));
  start("Financial twin");
  await screen.findByText("Offline");
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByText("₹821.23");
});
