export const classes = {
  asset: ["cash", "fixed deposit", "investment", "mutual fund", "other asset"],
  debt: ["education loan", "personal loan", "credit card", "other debt"],
  reserve: ["reserved funds", "emergency fund"],
  commitment: ["essential", "discretionary", "debt service"],
  account: ["current", "savings", "cash"],
  scope: ["register complete"],
};
export type Kind = keyof typeof classes;
export type Amount = number | null;
export type Format = (v: Amount) => string;
export type Holding = {
  entity: string;
  label: string;
  kind: Kind;
  class_name: string;
  minor: Amount;
  effective: string | null;
  age_days: Amount;
  evidence: string;
};
export type Point = {
  day: string;
  liquidity: Amount;
  net_worth: Amount;
  opening: Amount;
  closing: Amount;
  liquid: Amount;
  reserved: number;
  assets: Amount;
  debt: Amount;
  spending: number;
  income: number;
  scheduled: number;
  cash_flow: number;
  postings: number;
};
export type TwinState = {
  owner: string;
  known: string;
  currency: string;
  scale: number;
  revision: number;
  version: string;
  starts: string;
  ends: string;
  ledger_revisions: Record<string, number>;
  history: Point[];
  positions: Holding[];
  period: { savings: number; external: number; income: number; expenditure: number };
  changes: Record<string, Amount>;
  events: {
    id: number;
    effective: string;
    recorded: string;
    entity: string;
    kind: Kind;
    data: {
      label: string;
      class_name: string;
      minor: Amount;
      archived: boolean;
      due: string | null;
      cadence: string;
      until: string | null;
    };
  }[];
  scheduled: {
    day: string;
    amount: number;
    label: string;
    kind: string;
    remaining?: Amount;
    shortfall?: boolean;
  }[];
  quality: {
    scope_confirmed: boolean;
    minimum_liquidity: Amount;
    reasons: string[];
    missing: string[][];
    anchor_gaps?: string[][];
    duplicate_candidates?: number;
    excluded_rows: number;
  };
  indicators: Record<
    string,
    { definition: string; numerator: Amount; denominator: Amount; reason: string | null }
  >;
  evidence: {
    id: string;
    account_id: string;
    txn_date: string;
    merchant: string;
    category: string;
    direction: string;
    minor: number;
    transaction_type: string;
  }[];
  candidates: { merchant: string; next_expected: string; cadence: string; typical_minor: number }[];
  corrections: {
    id: string;
    transaction: string;
    revision: number;
    before: { category: string };
    after: { category: string };
  }[];
  imports: { id: string; starts: string; ends: string; revision: number }[];
};
export function ratio(n: Amount, d: Amount, unit: string) {
  if (n == null || d == null || d <= 0) return "Unavailable";
  const scaled = BigInt(Math.abs(n)) * (unit === "%" ? 1000n : 10n);
  const tenths = (scaled + BigInt(d) / 2n) / BigInt(d);
  return (n < 0 ? "−" : "") + String(tenths / 10n) + "." + String(tenths % 10n) + unit;
}
export function validate(s: TwinState, id: string, currency: string, start: string, end: string) {
  if (
    s.owner !== id ||
    s.currency !== currency ||
    s.starts !== start ||
    s.ends !== end ||
    s.version !== "twin/1.0" ||
    s.history[0]?.day !== start ||
    s.history.at(-1)?.day !== end ||
    s.history.some(
      (x) =>
        (x.net_worth != null &&
          (x.assets == null || x.debt == null || x.net_worth !== x.assets - x.debt)) ||
        (x.liquidity != null && (x.liquid == null || x.liquidity !== x.liquid - x.reserved)),
    )
  )
    throw Error("Financial state did not reconcile. Refresh to retry.");
  return s;
}
