import {
  clearSession,
  delay,
  getSession as readSession,
  setSession,
  type DemoUser,
} from "@/lib/cashronicle/session";

type AuthChangeCallback = (user: DemoUser | null) => void;
const authListeners = new Set<AuthChangeCallback>();

function notify(user: DemoUser | null) {
  authListeners.forEach((callback) => callback(user));
}

// A real authentication service will create accounts with an identity provider.
export async function signUp(name: string, email: string): Promise<DemoUser> {
  await delay();
  const user = { id: `demo-${Date.now()}`, name: name.trim(), email: email.trim() };
  setSession(user);
  notify(user);
  return user;
}

// A real authentication service will verify the supplied credentials.
export async function signIn(email: string, password: string): Promise<DemoUser | null> {
  await delay();
  if (email.trim().toLowerCase() !== "demo@cashronicle.app" || password !== "Demo@1234") {
    return null;
  }

  const user = { id: "demo-aarav", name: "Aarav", email: "demo@cashronicle.app" };
  setSession(user);
  notify(user);
  return user;
}

// A real authentication service will end the user's provider session.
export async function signOut(): Promise<void> {
  await delay();
  clearSession();
  notify(null);
}

// A real authentication service will retrieve the current provider session.
export function getSession(): DemoUser | null {
  return readSession();
}

// A real authentication service will subscribe to provider session changes.
export function onAuthChange(callback: AuthChangeCallback): () => void {
  authListeners.add(callback);
  return () => authListeners.delete(callback);
}
