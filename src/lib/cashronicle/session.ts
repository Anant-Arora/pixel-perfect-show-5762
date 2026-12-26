export interface DemoUser {
  id: string;
  name: string;
  email: string;
}

let currentSession: DemoUser | null = null;

export function getSession() {
  return currentSession;
}

export function setSession(user: DemoUser | null) {
  currentSession = user;
}

export function clearSession() {
  currentSession = null;
}

export function delay(ms = 600) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
