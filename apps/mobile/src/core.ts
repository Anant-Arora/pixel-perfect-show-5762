import type { Account, Answer, Forecast, Range, Report, Requester } from "./contracts";
export const tabs = ["Home", "Activity", "Intelligence", "Ask", "Profile"] as const;
export type Page =
  | (typeof tabs)[number]
  | "Accounts"
  | "Import"
  | "Entry"
  | "Spending"
  | "Recurring"
  | "Twin"
  | "Forecast"
  | "Goals"
  | "Scenarios"
  | "Habits"
  | "Journal"
  | "Reminders"
  | "Reflection"
  | "Permissions"
  | "Security";
export function back(stack: Page[]) {
  return stack.length > 1 ? stack.slice(0, -1) : stack[0] !== "Home" ? ["Home" as Page] : stack;
}
export function navigate(stack: Page[], next: Page) {
  return tabs.some((t) => t === next) ? [next] : [...stack, next];
}
export const day = (d: string, n: number) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export function today(zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).formatToParts(new Date());
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)?.value).join("-");
}
export function validDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && day(s, 0) === s;
}
export function range(starts: string, ends: string) {
  if (!validDate(starts) || !validDate(ends) || starts > ends || day(starts, 365) < ends)
    throw Error("Choose up to 366 days in YYYY-MM-DD format.");
  return { starts, ends };
}
export function money(n: number | null | undefined, a: Account, hidden = false) {
  if (n == null) return "Unknown";
  if (hidden) return "••••";
  if (!Number.isSafeInteger(n)) throw Error("Amount exceeds supported precision.");
  const raw = String(Math.abs(n)).padStart(a.scale + 1, "0");
  const whole = a.scale ? raw.slice(0, -a.scale) : raw;
  const value = Number(whole).toLocaleString(a.currency === "INR" ? "en-IN" : "en-US");
  return (
    (n < 0 ? "−" : "") +
    (a.currency === "INR" ? "₹" : a.currency + " ") +
    value +
    (a.scale ? "." + raw.slice(-a.scale) : "")
  );
}
export function minor(s: string, scale: number, zero = false) {
  const [w, f = ""] = s.trim().split(".");
  const n = Number(w + f.padEnd(scale, "0"));
  if (!/^\d+(\.\d+)?$/.test(s.trim()) || f.length > scale || n > 1e15 || n < (zero ? 0 : 1))
    throw Error("Check the amount and currency precision.");
  return n;
}
export function verify(ok: boolean) {
  if (!ok) throw Error("Scope changed. Refresh before continuing.");
}
export function check(a: Account, r: Report, p: Range) {
  const t = r.totals;
  verify(
    [r.categories, r.merchants].every(
      (g) => Object.values(g).reduce((s, v) => s + BigInt(v), 0n) === BigInt(t.gross),
    ) &&
      r.account_id === a.id &&
      a.revision === r.revision &&
      r.scale === a.scale &&
      r.currency === a.currency &&
      p.starts === r.starts &&
      p.ends === r.ends &&
      t.gross - t.refunds === t.expenditure &&
      t.income - t.expenditure === t.savings &&
      t.savings + t.internal + t.unresolved_transfers === t.net &&
      (r.opening === null || r.opening + t.net === r.closing),
  );
  return r;
}
export function evidence(a: Account, r: Answer) {
  verify(
    r.currency === a.currency &&
      r.scale === a.scale &&
      r.plan.account_id === a.id &&
      r.plan.revision === a.revision &&
      r.facts.every((f) => Number.isSafeInteger(f.value)),
  );
  return r;
}
export function forecast(a: Account, owner: string, r: Forecast, end: string, horizon: number) {
  verify(
    r.account === a.id &&
      r.owner === owner &&
      r.currency === a.currency &&
      r.ledger_revision === a.revision &&
      r.end === end &&
      r.horizon === horizon,
  );
  return r;
}
export function validateFile(name: string, size?: number | null) {
  if (!/\.csv$/i.test(name) || !size || size > 5242880)
    throw Error("Choose a nonempty CSV file of at most 5 MiB.");
}
export const confirm = (revision: number, keep: number[]) => ({
  revision,
  keep: [...new Set(keep)],
});
export const query = (params: Record<string, string | number>) =>
  Object.entries(params)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => k + "=" + encodeURIComponent(String(v)))
    .join("&");
export const activity = (p: Range, page: number, q = "", category = "", merchant = "") =>
  "/transactions?" + query({ ...p, offset: page * 30, limit: 31, q, category, merchant });
export const explain = (code: number) =>
  (
    ({
      401: "Session expired. Sign in again.",
      403: "Review processing permissions in Profile.",
      409: "The ledger changed. Refresh and review before retrying.",
      422: "Check the entered values and dates.",
      413: "Import exceeds the file or row limit.",
      429: "Too many requests. Wait and retry.",
    }) as Record<number, string>
  )[code] ?? "Unable to complete this request. Check connectivity and retry.";
export class Cache {
  private data = new Map<string, { at: number; result: unknown }>();
  private calls = new Set<AbortController>();
  constructor(private send: Requester) {}
  clear() {
    for (const c of this.calls) c.abort();
    this.calls.clear();
    this.data.clear();
  }
  async run<T>(
    path: string,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
    progress?: (percent: number) => void,
  ): Promise<T> {
    const read = method === "GET";
    const existing = this.data.get(path);
    if (signal?.aborted) throw Error("Cancelled");
    if (read && existing && Date.now() - existing.at < 15000) return existing.result as T;
    const c = new AbortController(),
      cancel = () => c.abort();
    this.calls.add(c);
    signal?.addEventListener("abort", cancel);
    const timer = setTimeout(cancel, 45000);
    try {
      const result = await this.send<T>(path, method, body, c.signal, progress);
      if (c.signal.aborted) throw Error("Cancelled");
      if (!read) this.data.clear();
      else if (!/journal|export|history|consent/.test(path)) {
        if (this.data.size >= 12) this.data.clear();
        this.data.set(path, { at: Date.now(), result });
      }
      return result;
    } finally {
      clearTimeout(timer);
      this.calls.delete(c);
      signal?.removeEventListener("abort", cancel);
    }
  }
}

export function compareScope(a: Account, x: import("./contracts").Comparison) {
  verify(
    x.source.account === a.id &&
      x.source.currency === a.currency &&
      (x.stale === true || x.source.ledger === a.revision),
  );
}
