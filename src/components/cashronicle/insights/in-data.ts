import type { Txn } from "@/components/cashronicle/transactions/tx-data";
import { inr, parseDate } from "@/components/cashronicle/transactions/tx-utils";

export const PALETTE = ["#E8E21A", "#27B59A", "#F5A524", "#7FD18A", "#8FB8FF", "#C9A7FF"];

export interface InsightText {
  text: string;
  fact?: string | undefined;
}

export interface InsightsView {
  summary: string;
  observations: InsightText[];
  suggestions: InsightText[];
  facts: string[];
  limitations: string[];
  source: string | null;
}

export interface CategoryStat {
  name: string;
  total: number;
  pct: number;
  count: number;
}
export interface MerchantStat {
  name: string;
  total: number;
  visits: number;
}
export interface RecurringItem {
  merchant: string;
  amount: number;
  frequency: string;
  last: string;
  count: number;
}
export interface ReviewItem {
  merchant: string;
  amount: number;
  date: string;
  category: string;
  typical: number;
}
export interface Persona {
  label: string;
  basis: string;
}

export interface Stats {
  spent: number;
  received: number;
  count: number;
  categories: CategoryStat[];
  merchants: MerchantStat[];
  months: string[];
  monthTotals: { month: string; total: number }[];
  weekendShare: number;
  recurring: RecurringItem[];
  review: ReviewItem[];
  topCategory: CategoryStat | null;
  persona: Persona | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

function frequency(dates: string[]): string {
  if (dates.length < 2) return "pattern flagged";
  const gaps: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    const a = parseDate(dates[i - 1] ?? "").getTime();
    const b = parseDate(dates[i] ?? "").getTime();
    gaps.push((b - a) / 86400000);
  }
  const g = median(gaps);
  if (g <= 9) return "weekly";
  if (g <= 40) return "monthly";
  if (g <= 100) return "every few months";
  return "yearly";
}

function makePersona(s: Omit<Stats, "persona">): Persona | null {
  const top = s.topCategory;
  if (!top || s.spent <= 0) return null;
  if (s.weekendShare >= 45 && top.name === "Food")
    return {
      label: "Weekend foodie",
      basis: `${s.weekendShare}% of your spending falls on weekends, and Food is your top category.`,
    };
  if (s.weekendShare >= 45)
    return {
      label: "Weekend spender",
      basis: `${s.weekendShare}% of your spending falls on weekends.`,
    };
  if (top.name === "Shopping" && top.pct >= 40)
    return { label: "Shopping-first", basis: `Shopping makes up ${top.pct}% of your spending.` };
  if (s.recurring.length >= 3)
    return {
      label: "Subscription collector",
      basis: `${s.recurring.length} of your payments look recurring.`,
    };
  if (top.name === "Food")
    return {
      label: "Everyday foodie",
      basis: `Food is your top category, at ${top.pct}% of spending.`,
    };
  if (top.pct < 30)
    return {
      label: "Well-spread spender",
      basis: `No single category is above 30% (top: ${top.name} at ${top.pct}%).`,
    };
  return {
    label: `${top.name}-focused`,
    basis: `${top.name} makes up ${top.pct}% of your spending.`,
  };
}

export function computeStats(items: Txn[]): Stats {
  const debits = items.filter((t) => t.direction === "debit");
  const credits = items.filter((t) => t.direction === "credit");
  const spent = round2(debits.reduce((a, t) => a + t.amount, 0));
  const received = round2(credits.reduce((a, t) => a + t.amount, 0));

  const catMap = new Map<string, { total: number; count: number }>();
  const catAmounts = new Map<string, number[]>();
  const merMap = new Map<string, { total: number; visits: number }>();
  const monthMap = new Map<string, number>();
  let weekend = 0;

  for (const t of debits) {
    const c = catMap.get(t.category) ?? { total: 0, count: 0 };
    c.total += t.amount;
    c.count += 1;
    catMap.set(t.category, c);
    catAmounts.set(t.category, [...(catAmounts.get(t.category) ?? []), t.amount]);
    const m = merMap.get(t.merchant) ?? { total: 0, visits: 0 };
    m.total += t.amount;
    m.visits += 1;
    merMap.set(t.merchant, m);
    const month = t.date.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) ?? 0) + t.amount);
    const day = parseDate(t.date).getDay();
    if (day === 0 || day === 6) weekend += t.amount;
  }

  const sorted = [...catMap.entries()].sort((a, b) => b[1].total - a[1].total);
  const top = sorted.slice(0, 5).map(([name, v]) => ({ name, total: v.total, count: v.count }));
  const rest = sorted.slice(5);
  if (rest.length) {
    const total = rest.reduce((a, [, v]) => a + v.total, 0);
    const count = rest.reduce((a, [, v]) => a + v.count, 0);
    const other = top.find((c) => c.name === "Other");
    if (other) {
      other.total += total;
      other.count += count;
    } else top.push({ name: "Other", total, count });
  }
  const categories: CategoryStat[] = top
    .sort((a, b) => b.total - a.total)
    .map((c) => ({
      ...c,
      total: round2(c.total),
      pct: spent > 0 ? round1((c.total / spent) * 100) : 0,
    }));

  const merchants: MerchantStat[] = [...merMap.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 6)
    .map(([name, v]) => ({ name, total: round2(v.total), visits: v.visits }));

  const months = [...monthMap.keys()].sort();
  const monthTotals = months.map((month) => ({ month, total: round2(monthMap.get(month) ?? 0) }));

  const recMap = new Map<string, Txn[]>();
  for (const t of debits)
    if (t.recurring) recMap.set(t.merchant, [...(recMap.get(t.merchant) ?? []), t]);
  const recurring: RecurringItem[] = [...recMap.entries()]
    .map(([merchant, rows]) => {
      const dates = rows.map((r) => r.date).sort();
      return {
        merchant,
        amount: round2(median(rows.map((r) => r.amount))),
        frequency: frequency(dates),
        last: dates[dates.length - 1] ?? "",
        count: rows.length,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const review: ReviewItem[] = debits
    .filter((t) => t.unusual)
    .map((t) => ({
      merchant: t.merchant,
      amount: t.amount,
      date: t.date,
      category: t.category,
      typical: round2(median(catAmounts.get(t.category) ?? [])),
    }))
    .sort((a, b) => b.amount - a.amount);

  const base = {
    spent,
    received,
    count: items.length,
    categories,
    merchants,
    months,
    monthTotals,
    weekendShare: spent > 0 ? Math.round((weekend / spent) * 100) : 0,
    recurring,
    review,
    topCategory: categories[0] ?? null,
  };
  return { ...base, persona: makePersona(base) };
}

const BASE_LIMITS = [
  "This is based only on the statement you uploaded. Cash and accounts that are not in the file are not included.",
  "Categories and merchant names are assigned automatically, so a few may be imperfect.",
  "The system can't tell whether a payment is useful or unwanted. That judgement is yours.",
];

// Rule-based text written from the computed numbers. Used for the demo profile and as a fallback.
export function buildLocalInsights(s: Stats): InsightsView {
  const limitations = [...BASE_LIMITS];
  if (s.months.length < 2)
    limitations.push("Only one month of data was found, so month-to-month trends are not shown.");

  if (s.count === 0 || s.spent <= 0) {
    return {
      summary: "There is no spending data to summarise yet.",
      observations: [],
      suggestions: [],
      facts: [],
      limitations,
      source: "rule-based",
    };
  }

  const top = s.topCategory;
  const merchant = s.merchants[0];
  const observations: InsightText[] = [];

  if (top)
    observations.push({
      text: `${top.name} is your largest category, at ${top.pct}% of spending.`,
      fact: `${inr(top.total)} across ${top.count} ${plural(top.count, "transaction", "transactions")}.`,
    });
  if (merchant)
    observations.push({
      text: `You spent the most at ${merchant.name}.`,
      fact: `${inr(merchant.total)} over ${merchant.visits} ${plural(merchant.visits, "visit", "visits")}.`,
    });
  if (s.weekendShare > 0)
    observations.push({
      text: `${s.weekendShare}% of your spending happened on weekends.`,
      fact: "Calculated from the dates of your transactions.",
    });
  if (s.recurring.length)
    observations.push({
      text: `${s.recurring.length} ${plural(s.recurring.length, "payment looks", "payments look")} recurring.`,
      fact: s.recurring.map((r) => r.merchant).join(", "),
    });
  if (s.review.length) {
    const r = s.review[0];
    observations.push({
      text: `${s.review.length} larger ${plural(s.review.length, "purchase", "purchases")} may be worth a quick look.`,
      fact: r ? `Largest: ${inr(r.amount)} at ${r.merchant}.` : undefined,
    });
  }
  if (s.months.length < 2)
    observations.push({
      text: "This is a one-month snapshot, so no trends are shown.",
      fact: "Upload another month to compare.",
    });

  const suggestions: InsightText[] = [];
  if (top)
    suggestions.push({
      text: `If you ever want to trim spending, ${top.name} is the largest place to look. The choice is yours.`,
    });
  const firstRecurring = s.recurring[0];
  if (firstRecurring)
    suggestions.push({
      text: `You may want to check whether you still use ${firstRecurring.merchant}. Keeping it is perfectly fine.`,
    });

  const summary =
    `Across ${s.count} transactions you spent ${inr(s.spent)}` +
    (s.received > 0 ? ` and received ${inr(s.received)}` : "") +
    "." +
    (top ? ` ${top.name} is the largest category.` : "");

  return { summary, observations, suggestions, facts: [], limitations, source: "rule-based" };
}

// ---- Reading the /insights response without assuming exact field names ----

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function pick(o: Obj, keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function toItems(value: unknown): InsightText[] {
  if (!Array.isArray(value)) return [];
  const out: InsightText[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      if (item.trim()) out.push({ text: item.trim() });
    } else if (isObj(item)) {
      const text = pick(item, [
        "text",
        "observation",
        "suggestion",
        "title",
        "message",
        "detail",
        "description",
        "fact",
      ]);
      const fact = pick(item, ["fact", "evidence", "supporting_fact", "data_fact", "basis"]);
      if (text) out.push(fact && fact !== text ? { text, fact } : { text });
    }
  }
  return out;
}

export function normalizeInsights(raw: unknown): InsightsView {
  const root: Obj = isObj(raw) ? raw : {};
  const nested = root["analysis"] ?? root["insights"];
  const inner: Obj = isObj(nested) ? nested : root;

  const list = (...keys: string[]): InsightText[] => {
    for (const k of keys) {
      const v = inner[k] ?? root[k];
      if (Array.isArray(v) && v.length) return toItems(v);
    }
    return [];
  };

  return {
    summary: pick(inner, ["summary"]) || pick(root, ["summary"]),
    observations: list("observations"),
    suggestions: list("optional_suggestions", "suggestions"),
    facts: list("data_facts", "facts").map((f) => f.text),
    limitations: list("limitations").map((l) => l.text),
    source: pick(root, ["source"]) || pick(inner, ["source"]) || null,
  };
}
