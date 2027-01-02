import sample from "./sample.json";
import type { Adapter, Report } from "./contracts";
export const adapter: Adapter = {
  demo: true,
  api: async <T>(path: string, method = "GET", body?: unknown) => {
    const [route, search] = path.split("?"),
      q = new URLSearchParams(search);
    const r = (sample.reports as unknown as Record<string, Report>)[
      q.get("starts") || "2026-12-01"
    ]!;
    let data: unknown;
    if (route === "/privacy/consent") data = { permissions: { financial: true } };
    if (route === "/v1/accounts") data = [sample.account];
    const base = "/v1/accounts/sample";
    if (route === base + "/summary") data = r;
    if (route === base + "/transactions")
      data = {
        currency: "INR",
        revision: 1,
        items: sample.rows.filter(
          (t) =>
            t.txn_date >= r.starts &&
            (!q.get("category") || t.category === q.get("category")) &&
            (!q.get("merchant") || t.merchant === q.get("merchant")) &&
            t.merchant.toLowerCase().includes((q.get("q") || "").toLowerCase()),
        ),
      };
    if (route === base + "/planning")
      data = {
        ledger: 1,
        currency: "INR",
        day: r.ends,
        goals: [
          {
            id: "a",
            name: "Emergency reserve",
            planned: 800000,
            target: 12000000,
            funded: 7200000,
            deadline: "2027-06-30",
          },
        ],
        saved: [],
      };
    if (route === base + "/forecast")
      return {
        account: "sample",
        owner: "sample",
        currency: "INR",
        ledger_revision: 1,
        end: r.ends,
        status: "insufficient history",
        samples: 0,
        reasons: ["One month of sample data. No prediction available."],
        horizon: (body as { horizon: number }).horizon,
      } as T;
    if (route === "/v1/twin/state")
      data = {
        owner: "sample",
        currency: "INR",
        ledger_revisions: { sample: 1 },
        known: "2026-12-31",
        history: [
          { day: r.starts + " · opening", net_worth: r.opening, liquidity: r.opening },
          { day: r.ends, net_worth: r.closing, liquidity: r.closing },
        ],
        positions: [{ entity: "sample", kind: "cash", label: "Everyday", minor: r.closing }],
        quality: { reasons: [] },
        events: [],
        indicators: {},
      };
    if (!data || method !== "GET") throw Error("Requires a connected build.");
    return data as T;
  },
};
