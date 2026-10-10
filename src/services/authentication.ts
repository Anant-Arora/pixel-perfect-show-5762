import { supabase } from "@/lib/supabase";
import { delay, setSession, type DemoUser } from "@/lib/cashronicle/session";

function toUser(u: { id: string; email?: string | null; user_metadata?: Record<string, any> }): DemoUser {
  return {
    id: u.id,
    name: (u.user_metadata?.["display_name"] as string) || u.email?.split("@")[0] || "there",
    email: u.email ?? "",
  };
}

// Real signup: creates the user in Supabase. A database trigger creates the profiles row.
export async function createAccount(name: string, email: string, password: string): Promise<DemoUser> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: name.trim() } },
  });
  if (error) throw new Error(error.message);
  // Supabase returns no identities when the email is already registered.
  if (data.user && data.user.identities?.length === 0) {
    throw new Error("This email is already registered. Try logging in instead.");
  }
  if (!data.session || !data.user) {
    throw new Error("Account created. Please check your email to confirm it, then log in.");
  }
  const user = toUser(data.user);
  setSession(user);
  return user;
}

// Real login. Returns null for wrong credentials so the login page can show a friendly message.
export async function signIn(email: string, password: string): Promise<DemoUser | null> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) return null;
  const user = toUser(data.user);
  setSession(user);
  return user;
}

// Call once when the app loads so a refresh keeps the user logged in.
export async function restoreSession(): Promise<DemoUser | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const user = toUser(data.session.user);
  setSession(user);
  return user;
}

export async function signOutUser(): Promise<void> {
  await supabase.auth.signOut();
}

// Kept as is: the demo path still works without Supabase.
export async function authenticateDemo(email: string, password: string): Promise<DemoUser | null> {
  await delay();
  if (email.trim().toLowerCase() !== "demo@cashronicle.app" || password !== "Demo@1234") {
    return null;
  }
  const user = { id: "demo-aarav", name: "Aarav", email: "demo@cashronicle.app" };
  setSession(user);
  return user;
}

export async function startDemoSession(): Promise<DemoUser> {
  const user = { id: "demo-aarav", name: "Aarav", email: "demo@cashronicle.app" };
  setSession(user);
  return user;
}