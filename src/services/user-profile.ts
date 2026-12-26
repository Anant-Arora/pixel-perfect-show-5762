import { supabase } from "@/lib/supabase";
import { delay, getSession } from "@/lib/cashronicle/session";

export interface DemoProfile {
  name: string;
  currency: "INR" | "USD" | "EUR" | "GBP";
  monthlyBudget: string;
  mainGoal: string;
}

// The database only accepts these goal values (from the SQL check constraint).
const GOALS = [
  "understand_spending",
  "reduce_unnecessary_spending",
  "track_recurring_payments",
  "monitor_monthly_budget",
  "improve_saving_habits",
];

// "Understand spending" -> "understand_spending"
function goalToDb(label: string): string | null {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return GOALS.includes(slug) ? slug : null;
}

// "understand_spending" -> "Understand spending"
function goalToLabel(slug: string | null): string {
  if (!slug) return "";
  const text = slug.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function budgetToDb(value: string): number | null {
  const n = parseFloat(value.replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

let savedProfile: DemoProfile | null = null;

export function clearProfile() {
  savedProfile = null;
}
function isDemoUser(id?: string) {
  return id === "demo-local";
}

// Saves to the profiles table for real users. The demo user stays in memory only.
export async function saveDemoProfile(profile: DemoProfile): Promise<DemoProfile> {
  const user = getSession();
  if (!user) throw new Error("Sign in first");
  const name = profile.name.trim() || user?.name || "Aarav";

  if (isDemoUser(user?.id)) {
    await delay();
    if (getSession()?.id !== user.id) throw new Error("Session changed");
    savedProfile = { ...profile, name };
    return savedProfile;
  }

  const { error } = await supabase.from("profiles").upsert({
    id: user!.id,
    display_name: name,
    currency: profile.currency,
    monthly_budget: budgetToDb(profile.monthlyBudget),
    main_goal: goalToDb(profile.mainGoal),
    onboarding_done: true,
    updated_at: new Date().toISOString(),
  });
  if (error || getSession()?.id !== user.id) throw new Error("Profile could not be saved.");

  savedProfile = { ...profile, name };
  return savedProfile;
}

// Loads the saved profile from Supabase (call it once after login).
export async function loadProfile(): Promise<DemoProfile | null> {
  const user = getSession();
  if (!user) throw new Error("Sign in first");
  if (isDemoUser(user?.id)) return savedProfile;

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, currency, monthly_budget, main_goal")
    .eq("id", user!.id)
    .maybeSingle();
  if (error || !data || getSession()?.id !== user.id) return null;

  savedProfile = {
    name: data.display_name ?? user!.name,
    currency: (data.currency as DemoProfile["currency"]) ?? "INR",
    monthlyBudget: data.monthly_budget != null ? String(data.monthly_budget) : "",
    mainGoal: goalToLabel(data.main_goal),
  };
  return savedProfile;
}

// Synchronous getter kept so existing pages still work.
export function getDemoProfile(): DemoProfile | null {
  return savedProfile;
}
