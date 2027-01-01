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
export type Grant = { policy_version: string; permissions: Record<string, boolean> };
export type Session = { id: string; name: string; currency?: string; zone?: string };
export type Requester = <T>(
  path: string,
  method?: string,
  body?: unknown,
  signal?: AbortSignal,
  progress?: (percent: number) => void,
) => Promise<T>;
export type Auth = {
  expired: (fn: () => void) => void;
  restore: () => Promise<Session | null>;
  login: (email: string, pw: string) => Promise<Session | null>;
  register: (email: string, pw: string) => Promise<void>;
  recover: (email: string) => Promise<void>;
  link: (url: string) => Promise<"recovery" | "verified">;
  reset: (pw: string) => Promise<void>;
  factor: (code: string) => Promise<Session | null>;
  logout: () => Promise<void>;
  profile: (name: string, currency: string, zone: string) => Promise<void>;
  refresh: (on: boolean) => void;
};
export type Adapter = { demo: boolean; api: Requester; auth?: Auth };
export type Topic = {
  account_id: string;
  starts: string;
  ends: string;
  revision: number;
  intent: string;
};
export type Answer = {
  status: string;
  currency: string;
  scale: number;
  plan: Topic;
  coverage: string;
  answer: string;
  method: string;
  source: string;
  facts: { label: string; value: number; unit: string; detail: string; source: string }[];
  evidence: string[];
  thread?: string;
  more: boolean;
};
export type Batch = Range & {
  id: string;
  state: string;
  revision: number;
  overlap: boolean;
  source: string;
  receipt?: { rows_accepted: number; rows_rejected: number };
  rows: {
    line: number;
    status: string;
    error?: string;
    warning?: string;
    minor?: number;
    merchant?: string;
    date?: string;
    direction?: string;
  }[];
};
export type Forecast = {
  end: string;
  currency: string;
  account: string;
  owner: string;
  ledger_revision: number;
  horizon: number;
  status: string;
  samples: number;
  version: string;
  days: number;
  reasons: string[];
  bands: Record<string, { median: number; low: number; high: number; method: string }>;
  risks: Group;
  trajectory: { day: string; mean_close: number | null; low: number | null; high: number | null }[];
};
export type Twin = {
  owner: string;
  currency: string;
  scale: number;
  known: string;
  ledger_revisions: Group;
  revision: number;
  history: {
    day: string;
    net_worth: number | null;
    liquidity: number | null;
    assets: number | null;
    debt: number | null;
  }[];
  positions: {
    entity: string;
    label: string;
    class_name: string;
    kind: string;
    minor: number | null;
  }[];
  events: { id: number; effective: string; data: { label: string; minor: number | null } }[];
  quality: { reasons: string[] };
  indicators: Record<
    string,
    {
      definition: string;
      reason: string | null;
      numerator: number | null;
      denominator: number | null;
    }
  >;
};
export type Goal = {
  id: string;
  name: string;
  funded: number;
  target: number;
  deadline: string;
  planned: number;
  archived?: boolean;
};
export type Planning = {
  day: string;
  currency: string;
  ledger: number;
  twin: number;
  revision: number;
  goals: Goal[];
  saved: { id: string; name: string; stale: boolean }[];
};
export type Comparison = {
  source: { account: string; ledger: number; currency: string };
  stale: boolean;
  results: {
    name: string;
    closing: number;
    shortfall: string | null;
    cost_delta: number;
    runway: number;
    reserve: number;
  }[];
};
