import { delay, setSession, type DemoUser } from "@/lib/cashronicle/session";

// A real authentication service will verify credentials with an identity provider.
export async function createDemoAccount(name: string, email: string): Promise<DemoUser> {
  await delay();
  const user = { id: `demo-${Date.now()}`, name: name.trim(), email: email.trim() };
  setSession(user);
  return user;
}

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