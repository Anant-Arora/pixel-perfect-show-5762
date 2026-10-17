import { supabase } from "@/lib/supabase";

export type Currency = "INR" | "USD" | "EUR" | "GBP";
export type Reminder = "gentle" | "practical" | "minimal";
export type Detail = "brief" | "detailed";

export interface Settings {
  name: string;
  currency: Currency;
  budget: string;
  goal: string;
  reminder: Reminder;
  detail: Detail;
  watch: string[];
  notes: string;
}

export interface Loaded {
  settings: Settings;
  email: string;
  since: string;
  demo: boolean;
}

export const CURRENCIES: Currency[] = ["INR", "USD", "EUR", "GBP"];
const SYMBOL: Record<Currency, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
export const NOTES_MAX = 300;

// These ids match the allowed values of the profiles.main_goal column.
export const GOALS = [
  { id: "understand_spending", title: "Understand spending", text: "See clearly where your money goes." },
  { id: "reduce_unnecessary_spending", title: "Reduce unnecessary spending", text: "Notice small habits you may want to trim." },
  { id: "track_recurring_payments", title: "Track recurring payments", text: "Keep an eye on subscriptions and repeats." },
  { id: "monitor_monthly_budget", title: "Monitor monthly budget", text: "Stay aware of how much is left this month." },
  { id: "improve_saving_habits", title: "Improve saving habits", text: "Build a steady habit of setting money aside." },
] as const;

export const REMINDERS = [
  { id: "gentle", title: "Gentle", text: "Soft, encouraging wording." },
  { id: "practical", title: "Practical", text: "Short and to the point." },
  { id: "minimal", title: "Minimal", text: "Only the essentials." },
] as const;

export const DETAILS = [
  { id: "brief", title: "Brief", text: "Short answers in chat." },
  { id: "detailed", title: "Detailed", text: "More explanation and context." },
] as const;

export const WATCH = ["Food", "Groceries", "Shopping", "Transport", "Entertainment", "Bills", "Health", "Travel"];

export const DEFAULTS: Settings = {
  name: "",
  currency: "INR",
  budget: "",
  goal: "understand_spending",
  reminder: "gentle",
  detail: "brief",
  watch: [],
  notes: "",
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const asCurrency = (v: unknown): Currency | null =>
  v === "INR" || v === "USD" || v === "EUR" || v === "GBP" ? v : null;
const asReminder = (v: unknown): Reminder | null =>
  v === "gentle" || v === "practical" || v === "minimal" ? v : null;
const asDetail = (v: unknown): Detail | null => (v === "brief" || v === "detailed" ? v : null);
const isGoal = (v: unknown): v is string => GOALS.some((g) => g.id === v);

export function money(n: number, currency: Currency): string {
  return SYMBOL[currency] + Math.round(n).toLocaleString(currency === "INR" ? "en-IN" : "en-US");
}

export function symbol(currency: Currency): string {
  return SYMBOL[currency];
}

export function parseBudget(text: string): number | null {
  const n = parseFloat(text.replace(/,/g, "").trim());
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function validate(s: Settings): string | null {
  if (!s.name.trim()) return "Enter a display name.";
  if (s.name.trim().length > 60) return "Please keep the display name under 60 characters.";
  if (s.budget.trim() !== "") {
    const n = parseBudget(s.budget);
    if (n === null || n > 100000000) return "Enter the monthly budget as a number, or leave it empty.";
  }
  return null;
}

export function validatePassword(pw: string, again: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Add at least one letter and one number.";
  if (pw !== again) return "The two passwords do not match.";
  return null;
}

// ---- Preferences: stored in profile_answers, with a copy on this device ----

function answersOf(s: Settings) {
  return {
    reminder_style: s.reminder,
    answer_detail: s.detail,
    categories_to_watch: s.watch,
    notes: s.notes.trim(),
  };
}

function prefsOf(raw: unknown): Partial<Pick<Settings, "reminder" | "detail" | "watch" | "notes">> {
  const out: Partial<Pick<Settings, "reminder" | "detail" | "watch" | "notes">> = {};
  if (!isObj(raw)) return out;
  const r = asReminder(raw["reminder_style"]);
  if (r) out.reminder = r;
  const d = asDetail(raw["answer_detail"]);
  if (d) out.detail = d;
  const w = raw["categories_to_watch"];
  if (Array.isArray(w)) out.watch = w.filter((x): x is string => typeof x === "string" && WATCH.includes(x));
  const n = raw["notes"];
  if (typeof n === "string") out.notes = n.slice(0, NOTES_MAX);
  return out;
}

const KEY = "cr-settings";

function readLocal(): Partial<Settings> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!isObj(raw)) return {};
    const out: Partial<Settings> = { ...prefsOf(raw["answers"]) };
    const n = raw["name"];
    if (typeof n === "string") out.name = n;
    const c = asCurrency(raw["currency"]);
    if (c) out.currency = c;
    const b = raw["budget"];
    if (typeof b === "string") out.budget = b;
    const g = raw["goal"];
    if (isGoal(g)) out.goal = g;
    return out;
  } catch {
    return {};
  }
}

function writeLocal(s: Settings) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ name: s.name, currency: s.currency, budget: s.budget, goal: s.goal, answers: answersOf(s) }),
    );
  } catch {
    /* storage can be unavailable */
  }
}

async function userId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Your session has ended. Please log in again.");
  return id;
}

export async function loadSettings(): Promise<Loaded> {
  const local = readLocal();
  const { data: sess } = await supabase.auth.getSession();
  const session = sess.session;

  if (!session) {
    return { settings: { ...DEFAULTS, ...local, name: local.name ?? "Aarav" }, email: "", since: "", demo: true };
  }

  const uid = session.user.id;
  const [profileRes, answersRes] = await Promise.all([
    supabase.from("profiles").select("display_name, currency, monthly_budget, main_goal").eq("id", uid).maybeSingle(),
    supabase.from("profile_answers").select("answers").eq("user_id", uid).maybeSingle(),
  ]);
  if (profileRes.error) throw new Error("profile");

  const row: Obj = isObj(profileRes.data) ? profileRes.data : {};
  const meta: unknown = session.user.user_metadata;
  const metaName = isObj(meta) && typeof meta["display_name"] === "string" ? (meta["display_name"] as string) : "";
  const email = session.user.email ?? "";

  const stored = answersRes.error || !isObj(answersRes.data) ? undefined : answersRes.data["answers"];
  const prefs = stored === undefined ? prefsOf({}) : prefsOf(stored);
  const localPrefs = prefsOf({
    reminder_style: local.reminder,
    answer_detail: local.detail,
    categories_to_watch: local.watch,
    notes: local.notes,
  });

  const budgetValue = row["monthly_budget"];
  const budgetNum = budgetValue === null || budgetValue === undefined ? NaN : Number(budgetValue);
  const displayName = row["display_name"];
  const mainGoal = row["main_goal"];

  const settings: Settings = {
    ...DEFAULTS,
    ...(stored === undefined ? localPrefs : {}),
    ...prefs,
    name: (typeof displayName === "string" && displayName.trim()) || metaName || email.split("@")[0] || "",
    currency: asCurrency(row["currency"]) ?? "INR",
    budget: Number.isFinite(budgetNum) ? String(budgetNum) : "",
    goal: isGoal(mainGoal) ? mainGoal : DEFAULTS.goal,
  };

  const created = new Date(session.user.created_at);
  const since = Number.isNaN(created.getTime())
    ? ""
    : created.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return { settings, email, since, demo: false };
}

export async function saveSettings(s: Settings, demo: boolean): Promise<{ prefsSaved: boolean }> {
  writeLocal(s);
  if (demo) return { prefsSaved: false };

  const uid = await userId();
  const { error } = await supabase.from("profiles").upsert({
    id: uid,
    display_name: s.name.trim(),
    currency: s.currency,
    monthly_budget: s.budget.trim() === "" ? null : parseBudget(s.budget),
    main_goal: s.goal || null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("We couldn't save your profile. Please try again.");

  const { error: answersError } = await supabase.from("profile_answers").upsert({
    user_id: uid,
    answers: answersOf(s),
    updated_at: new Date().toISOString(),
  });
  return { prefsSaved: !answersError };
}

export async function changePassword(pw: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) throw new Error(error.message || "We couldn't change your password. Please try again.");
}

// ---- Export, clear and delete: the user's own rows only, through their own login ----

const TX_COLS = [
  "txn_date",
  "amount",
  "direction",
  "merchant",
  "category",
  "transaction_type",
  "possible_recurring",
  "possible_unusual",
];

async function fetchAll(table: string, columns: string, order: string): Promise<Obj[]> {
  const out: Obj[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(order, { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error("We couldn't read your data right now. Please try again.");
    const rows = (Array.isArray(data) ? data : []) as unknown as Obj[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

// Stops spreadsheet programs from running text that starts with = + - or @
function cell(v: unknown): string {
  let t = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export interface ExportBundle {
  json: string;
  csv: string;
  transactions: number;
  nudges: number;
}

export async function buildExport(): Promise<ExportBundle> {
  await userId();
  const transactions = await fetchAll("transactions", TX_COLS.join(","), "txn_date");
  let nudges: Obj[] = [];
  try {
    nudges = (await fetchAll("nudges", "*", "created_at")).map((n) => {
      const copy: Obj = { ...n };
      delete copy["user_id"];
      return copy;
    });
  } catch {
    nudges = [];
  }
  const csv = [TX_COLS.join(","), ...transactions.map((t) => TX_COLS.map((c) => cell(t[c])).join(","))].join("\n");
  const json = JSON.stringify({ exported_at: new Date().toISOString(), transactions, nudges }, null, 2);
  return { json, csv, transactions: transactions.length, nudges: nudges.length };
}

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Order matters: children before the rows they point to.
const DATA_TABLES = [
  "nudge_feedback",
  "nudges",
  "chat_messages",
  "processed_statement_summaries",
  "transactions",
  "uploads",
  "spending_profiles",
  "profile_answers",
];
const MISSING = new Set(["42P01", "PGRST205"]); // table does not exist: nothing to delete

async function wipe(uid: string, tables: string[]): Promise<string[]> {
  const failed: string[] = [];
  for (const table of tables) {
    const { error } = await supabase.from(table).delete().eq("user_id", uid);
    if (error && !MISSING.has(error.code)) failed.push(table);
  }
  return failed;
}

export async function clearChatHistory(): Promise<boolean> {
  const failed = await wipe(await userId(), ["chat_messages"]);
  try {
    localStorage.removeItem("cr-chat-feedback");
  } catch {
    /* ignore */
  }
  return failed.length === 0;
}

export async function deleteAllData(): Promise<string[]> {
  const failed = await wipe(await userId(), DATA_TABLES);
  if (failed.length === 0) {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem("cr-chat-feedback");
      sessionStorage.removeItem("cr-pending-question");
    } catch {
      /* ignore */
    }
  }
  return failed;
}