import { delay, getSession } from "@/lib/cashronicle/session";

export interface DemoProfile {
  name: string;
  currency: "INR" | "USD" | "EUR" | "GBP";
  monthlyBudget: string;
  mainGoal: string;
}

let savedProfile: DemoProfile | null = null;

// A real profile service will save these preferences to the user's account.
export async function saveDemoProfile(profile: DemoProfile): Promise<DemoProfile> {
  await delay();
  const user = getSession();
  savedProfile = { ...profile, name: profile.name.trim() || user?.name || "Aarav" };
  return savedProfile;
}

export function getDemoProfile(): DemoProfile | null {
  return savedProfile;
}