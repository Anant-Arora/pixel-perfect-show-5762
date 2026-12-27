import { apiRequest } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { z } from "zod";
export interface Account {
  id: string;
  label: string;
  currency: string;
  scale: number;
  zone: string;
  revision: number;
}
export type Range = { starts: string; ends: string };
export type Totals = {
  income: number;
  gross: number;
  expenditure: number;
  refunds: number;
  savings: number;
  net: number;
  count: number;
  internal: number;
  unresolved_transfers: number;
};
export type Group = Record<string, number>;
export type Report = Range & {
  account_id: string;
  currency: string;
  revision: number;
  scale: number;
  covered_days: number;
  coverage: string;
  closing: number | null;
  opening: number | null;
  balance_coverage: boolean;
  totals: Totals;
  velocity_ratio: [number, number] | null;
  categories: Group;
  merchants: Group;
  merchant_details: Record<string, { count: number; categories: Group; monthly: Group }>;
  category_months: Record<string, Group>;
  aggregates: Record<string, Totals>;
  budgets: Record<
    string,
    { spent: number; budget: number | null; remaining: number | null; complete: boolean }
  >;
  candidates: {
    merchant: string;
    cadence: string;
    next_expected: string;
    typical_minor: number;
    price_change_minor: number;
    evidence: string[];
    variable: boolean;
    possible_missed: boolean;
    limitation: string;
  }[];
};
export type Tx = {
  id: string;
  txn_date: string;
  minor: number;
  direction: string;
  merchant: string;
  category: string;
  transaction_type: string;
  upload_id: string;
  source_row: number;
  classification: { source: string; similarity?: number; match?: string; pair?: string };
};
export type Filters = Partial<Range> & {
  category?: string;
  merchant?: string;
  kind?: string;
  q?: string;
};
export const widgets = [
  "Cash flow",
  "Categories",
  "Activity",
  "Merchants",
  "Budget",
  "Recurring",
  "Reconciliation",
] as const;
const prefsSchema = z.object({
  account: z.string(),
  period: z.enum(["Month", "Quarter", "Year", "Previous month"]),
  dark: z.boolean(),
  hidden: z.boolean(),
  code: z.boolean(),
  order: z.array(z.enum(widgets)),
  off: z.array(z.enum(widgets)),
  budgets: z.record(z.string(), z.number().int().positive().max(1e15)),
});
export type Prefs = z.infer<typeof prefsSchema>;
export const defaults: Prefs = {
  account: "",
  period: "Month",
  dark: false,
  hidden: false,
  code: false,
  order: [...widgets],
  off: [],
  budgets: {},
};
export async function preferences(id: string, signal: AbortSignal) {
  const { data, error } = await supabase
    .from("profiles")
    .select("dashboard")
    .eq("id", id)
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw Error("Could not load preferences.");
  const parsed = prefsSchema.safeParse(data?.dashboard);
  return parsed.success ? parsed.data : defaults;
}
export async function save(id: string, dashboard: Prefs) {
  const { error } = await supabase
    .from("profiles")
    .upsert({ id, dashboard: prefsSchema.parse(dashboard) });
  if (error) throw Error("Preferences could not be saved.");
}
export function money(a: Account, p: Prefs) {
  const fmt = new Intl.NumberFormat(a.currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: a.currency,
    currencyDisplay: p.code ? "code" : "symbol",
    minimumFractionDigits: a.scale,
    maximumFractionDigits: a.scale,
  });
  return (n: number | null | undefined) => {
    if (n == null) return "Unavailable";
    if (p.hidden) return "••••";
    if (!Number.isSafeInteger(n)) throw Error("Amount outside exact range");
    const digits = String(Math.abs(n)).padStart(a.scale + 1, "0");
    const whole = a.scale ? digits.slice(0, -a.scale) : digits;
    return fmt
      .formatToParts(n < 0 && whole === "0" ? -0 : BigInt(whole) * (n < 0 ? -1n : 1n))
      .map((part) => (part.type === "fraction" ? digits.slice(-a.scale) : part.value))
      .join("");
  };
}
export function minor(s: string, scale: number) {
  if (!/^\d+(\.\d+)?$/.test(s)) throw Error("Enter a positive decimal amount.");
  const [w, f = ""] = s.split(".");
  const n = Number(w + f.padEnd(scale, "0"));
  if (f.length > scale || n > 1e15 || n <= 0) throw Error("Check currency precision and amount.");
  return n;
}
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const day = (date: string, delta = 0) => iso(new Date(Date.parse(date) + delta * 86400000));
export const days = (r: Range) => 1 + (Date.parse(r.ends) - Date.parse(r.starts)) / 86400000;
export function period(a: Account, p: Prefs["period"], today = new Date()): Range {
  const [year, month] = new Intl.DateTimeFormat("sv-SE", { timeZone: a.zone })
    .format(today)
    .split("-")
    .map(Number);
  const m = month! - 1;
  const start =
    p === "Year" ? 0 : p === "Quarter" ? m - (m % 3) : p === "Previous month" ? m - 1 : m;
  return {
    starts: iso(new Date(Date.UTC(year!, start, 1))),
    ends: iso(new Date(Date.UTC(year!, start + (p === "Year" ? 12 : p === "Quarter" ? 3 : 1), 0))),
  };
}
export function check(r: Report, a: Account, range: Range) {
  const t = r.totals;
  const sum = (g: Group) => Object.values(g).reduce((s, n) => s + BigInt(n), 0n);
  if (
    r.account_id !== a.id ||
    r.currency !== a.currency ||
    r.scale !== a.scale ||
    r.starts !== range.starts ||
    r.ends !== range.ends ||
    r.revision !== a.revision ||
    sum(r.categories) !== BigInt(t.gross) ||
    sum(r.merchants) !== BigInt(t.gross) ||
    t.gross - t.refunds !== t.expenditure ||
    t.income - t.expenditure !== t.savings ||
    t.savings + t.internal + t.unresolved_transfers !== t.net ||
    (r.opening !== null && r.opening + t.net !== r.closing)
  )
    throw Error("Ledger changed or totals disagree. Refresh the account.");
  return r;
}
export function list<T>(path: string, signal: AbortSignal) {
  return apiRequest<T>(path, { signal });
}
export async function accounts(signal: AbortSignal) {
  const found: Account[] = [];
  for (;;) {
    const batch = await list<Account[]>("/v1/accounts?limit=200&offset=" + found.length, signal);
    found.push(...batch);
    if (batch.length < 200) return found;
  }
}
export const base = (a: Account) => "/v1/accounts/" + a.id;
export const params = (o: Record<string, string | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v) as string[][]).toString();
export type Scope = {
  a: Account;
  r: Report;
  fmt: ReturnType<typeof money>;
  key: string[];
  drill: (f: Filters) => void;
  open: (v: string) => void;
  refresh: () => Promise<void>;
  hidden: boolean;
};
export const sorted = (g: Group) => Object.entries(g).sort((a, b) => b[1] - a[1]);
export const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
