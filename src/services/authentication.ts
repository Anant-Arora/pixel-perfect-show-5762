import { demoMode, storageKey, supabase } from "@/lib/supabase";
import { getSession, setSession, type DemoUser } from "@/lib/cashronicle/session";
import { clearProfile } from "./user-profile";

type Listener = (user: DemoUser | null) => void;
const listeners = new Set<Listener>();
let revision = 0;
let pending: Promise<DemoUser | null> | undefined;
export function onAuthChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publish(user: DemoUser | null) {
  if (!user || getSession()?.id !== user.id) {
    clearProfile();
    try {
      localStorage.removeItem("cr-settings");
      localStorage.removeItem("cr-chat-feedback");
      sessionStorage.removeItem("cr-pending-question");
    } catch {
      /* storage may be disabled */
    }
  }
  setSession(user);
  listeners.forEach((fn) => fn(user));
  return user;
}

export function restore(): Promise<DemoUser | null> {
  if (demoMode) return Promise.resolve(getSession());
  if (pending) return pending;
  const version = revision;
  pending = (async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        const {
          data: { user },
        } = await supabase.auth.getUser(session.access_token);
        if (user?.email_confirmed_at && user.id === session.user.id) {
          const active = await supabase.rpc("active_session");
          if (active.data === true && !active.error && version === revision) {
            const label: unknown = user.user_metadata["display_name"];
            return publish({
              id: user.id,
              email: user.email ?? "",
              name: typeof label === "string" ? label : "Member",
            });
          }
        }
      }
    } catch {
      /* fail closed */
    }
    return version === revision ? publish(null) : null;
  })().finally(() => {
    if (version === revision) pending = undefined;
  });
  return pending;
}

export function invalidate() {
  revision++;
  pending = undefined;
  publish(null);
}

export async function signUp(name: string, email: string, password: string) {
  if (demoMode) throw new Error("Offline demo");
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: name.trim() },
      emailRedirectTo: location.origin + "/profile-setup",
    },
  });
  if (error) throw new Error("Registration failed");
  return data.session ? restore() : null;
}

export async function signIn(email: string, password: string) {
  if (demoMode) return false;
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.session) return false;
  const factor = data.user.factors?.find(
    (f) => f.status === "verified" && f.factor_type === "totp",
  );
  if (factor) {
    const code = window.prompt("Enter your six-digit authenticator code");
    if (
      !code ||
      (await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })).error
    ) {
      await signOut();
      return false;
    }
  }
  revision++;
  pending = undefined;
  return !!(await restore());
}

export async function signOut() {
  invalidate();
  if (demoMode) return;
  try {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) throw error;
  } catch {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(storageKey + "-code-verifier");
    window.location.replace("/login?logout=local");
  } finally {
    invalidate();
  }
}

export function startDemo() {
  if (demoMode) publish({ id: "demo-local", name: "Aarav", email: "" });
}

export async function recovery(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: location.origin + "/login?reset=1",
  });
  if (error) throw new Error("Recovery unavailable");
}
