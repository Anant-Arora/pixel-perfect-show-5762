import { demoMode } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";

export interface Txn {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // always positive; direction says which way the money moved
  direction: "debit" | "credit";
  merchant: string;
  category: string;
  type: string;
  recurring: boolean;
  unusual: boolean;
}

export interface TxnResult {
  items: Txn[];
  demo: boolean;
}

type DemoRow = [string, string, string, number, "debit" | "credit", string, boolean, boolean];

// Demo data only. Real users see their own saved transactions instead.
const DEMO_ROWS: DemoRow[] = [
  ["2026-01-01", "Swiggy", "Food", 450, "debit", "purchase", false, false],
  ["2026-01-02", "Brew & Co Cafe", "Food", 180, "debit", "purchase", false, false],
  ["2026-01-02", "Brew & Co Cafe", "Food", 180, "debit", "purchase", false, false],
  ["2026-01-03", "Netflix", "Entertainment", 499, "debit", "subscription", true, false],
  ["2026-01-05", "Myntra", "Shopping", 1899, "debit", "purchase", false, false],
  ["2026-01-07", "Salary", "Income", 45000, "credit", "income", false, false],
  ["2026-01-09", "Personal transfer", "Transfers", 2000, "debit", "transfer", false, false],
  ["2026-01-10", "Spotify", "Entertainment", 119, "debit", "subscription", true, false],
  ["2026-01-12", "Amazon", "Shopping", 799, "debit", "purchase", false, false],
  ["2026-01-14", "BigBasket", "Groceries", 1245.5, "debit", "purchase", false, false],
  ["2026-01-16", "Uber", "Transport", 320, "debit", "purchase", false, false],
  ["2026-01-18", "ATM withdrawal", "Other", 5000, "debit", "cash withdrawal", false, false],
  ["2026-01-20", "Zomato", "Food", 620, "debit", "purchase", false, false],
  ["2026-01-22", "Electronics Hub", "Shopping", 24999, "debit", "purchase", false, true],
  ["2026-01-24", "FitZone Gym", "Health", 1500, "debit", "subscription", true, false],
  ["2026-01-25", "PharmaPlus", "Health", 640, "debit", "purchase", false, false],
  ["2026-01-27", "Swiggy", "Food", 380, "debit", "purchase", false, false],
  ["2026-01-28", "Amazon", "Shopping", 799, "credit", "refund", false, false],
  ["2026-01-29", "MetroRide", "Transport", 150, "debit", "purchase", false, false],
  ["2026-01-30", "PowerGrid Utilities", "Bills", 2150, "debit", "bill", false, false],
  ["2026-02-01", "Swiggy", "Food", 520, "debit", "purchase", false, false],
  ["2026-02-03", "Netflix", "Entertainment", 499, "debit", "subscription", true, false],
  ["2026-02-05", "Brew & Co Cafe", "Food", 190, "debit", "purchase", false, false],
  ["2026-02-07", "Salary", "Income", 45000, "credit", "income", false, false],
  ["2026-02-10", "Spotify", "Entertainment", 119, "debit", "subscription", true, false],
  ["2026-02-12", "Amazon", "Shopping", 1150, "debit", "purchase", false, false],
  ["2026-02-14", "PharmaPlus", "Health", 640, "debit", "purchase", false, false],
  ["2026-02-20", "Uber", "Transport", 295, "debit", "purchase", false, false],
  ["2026-02-24", "FitZone Gym", "Health", 1500, "debit", "subscription", true, false],
];

function demoItems(): Txn[] {
  return DEMO_ROWS.map(
    ([date, merchant, category, amount, direction, type, recurring, unusual], i) => ({
      id: `demo-${i}`,
      date,
      merchant,
      category,
      amount,
      direction,
      type,
      recurring,
      unusual,
    }),
  );
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function toTxn(row: unknown, index: number): Txn | null {
  const r = (row ?? {}) as Record<string, unknown>;
  const amount = Number(r["amount"]);
  const date = String(r["txn_date"] ?? "").slice(0, 10);
  if (!Number.isFinite(amount) || date.length !== 10) return null;
  return {
    id: text(r["id"], `row-${index}`),
    date,
    amount: Math.abs(amount),
    direction: r["direction"] === "credit" ? "credit" : "debit",
    merchant: text(r["merchant"], "Unknown"),
    category: text(r["category"], "Other"),
    type: text(r["transaction_type"], "purchase"),
    recurring: r["possible_recurring"] === true,
    unusual: r["possible_unusual"] === true,
  };
}

// Reads the signed-in user's own rows. Row Level Security limits the result to that user.
// A later version can swap this one function for a backend endpoint.
export async function fetchTransactions(): Promise<TxnResult> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session && !demoMode) throw new Error("Session expired.");
  if (demoMode) return { items: demoItems(), demo: true };

  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, txn_date, amount, direction, merchant, category, transaction_type, possible_recurring, possible_unusual",
    )
    .order("txn_date", { ascending: false })
    .limit(1000);

  if (error) throw new Error("We couldn't load your transactions. Please try again.");

  const items = (data ?? []).map((row, i) => toTxn(row, i)).filter((t): t is Txn => t !== null);
  return { items, demo: false };
}
