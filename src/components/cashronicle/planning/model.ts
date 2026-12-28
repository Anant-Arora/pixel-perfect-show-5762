export const kinds = {
  purchase: "One-time purchase",
  increase: "Higher expenses",
  reduction: "Lower expenses",
  subscription: "New subscription",
  cancel: "Cancel subscription",
  raise: "Salary increase",
  cut: "Salary reduction",
  delay: "Delay receipts",
  pause: "Interrupt income",
  emergency: "Emergency expense",
  rent: "Rent increase",
  move: "Relocation",
  education: "Education",
  contribution: "Replace goal contribution",
  income: "Other income",
  expense: "Other expense",
};
export type Event = {
  kind: keyof typeof kinds;
  start: string;
  until: string | null;
  repeat: string;
  amount: number;
  delay: number;
  goal: string | null;
};
export type Goal = {
  id: string;
  name: string;
  deadline: string;
  frequency: string;
  priority: number;
  target: number;
  planned: number;
  protected: number;
  funded: number;
  minimum: number;
  maximum: number;
  archived: boolean;
};
export type Branch = { expense_bps?: number; name: string; events: Event[] };
export const controls = {
  income: "Monthly income",
  essential: "Monthly essentials",
  reserve: "Emergency reserve",
  surplus: "Monthly funding cap",
  budget: "Full-run budget",
};
export type Plan = {
  horizon: number;
  seed: number;
  samples: number;
  assumptions: { [K in keyof typeof controls]: number } & { inflation_bps: number; payday: number };
  alternatives: Branch[];
};
export type Workspace = {
  day: string;
  revision: number;
  twin: number;
  ledger: number;
  zone: string;
  scale: number;
  currency: string;
  opening: number | null;
  reserved: number | null;
  goals: Goal[];
  history: { day: string; goal: Goal }[];
  saved: {
    id: string;
    name: string;
    plan: Plan;
    stale: boolean;
    known: string;
    summary: number[];
  }[];
};
type Outcome = {
  name: string;
  closing: number;
  minimum: number;
  net: number;
  available: number;
  shortfall: string | null;
  runway: number;
  coverage_days: number | null;
  reserve: number;
  recovery: number;
  budget_left: number | null;
  spending: number;
  cash_delta: number;
  cost_delta: number;
  liquidity_delta: number;
  monthly: Record<string, number>;
  timeline: [string, number, number][];
  goals: {
    id: string;
    name: string;
    status: string;
    target: number;
    funded: number;
    required: number | null;
    gap: number;
    completion: string | null;
    delay_days: number | null;
  }[];
  bindings: { day: string; reason: string; goal: string | null; amount: number }[];
  risk: null | {
    draws: number;
    blocks: number;
    closing: number[];
    minimum: number[];
    paired: number[];
    depleted: number;
    shortfall: number;
    overrun: number | null;
    goals: Record<string, number>;
    half_change: number | null;
  };
};
export type Report = {
  source: {
    known: string;
    day: string;
    account: string;
    currency: string;
    zone: string;
    twin: number;
    ledger: number;
    opening: number;
    reserved: number;
    model: string | null;
    goals: Goal[];
    postings: number;
    dues: [string, string, number][];
    warnings: string[];
  };
  calculated: string;
  stale: boolean;
  plan: Plan;
  results: Outcome[];
};
