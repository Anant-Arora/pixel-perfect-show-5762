import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authenticateDemo, createDemoAccount } from "@/services/authentication";
import { clearSession, getSession, setSession, type DemoUser } from "@/lib/cashronicle/session";

type AuthListener = (user: DemoUser | null) => void;
const authListeners = new Set<AuthListener>();

function notifyAuthChange(user: DemoUser | null) {
  authListeners.forEach((listener) => listener(user));
}

export function onAuthChange(callback: AuthListener) {
  authListeners.add(callback);
  return () => authListeners.delete(callback);
}

export interface CashronicleAuth {
  user: DemoUser | null;
  isDemo: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string) => Promise<DemoUser>;
  signOut: () => void;
  startDemo: () => void;
}

const AuthContext = createContext<CashronicleAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthChange((nextUser) => {
      setUser(nextUser);
      if (!nextUser) setIsDemo(false);
    });
    setUser(getSession());
    setIsLoading(false);
    return unsubscribe;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await authenticateDemo(email, password);
    if (!signedIn) return false;
    setIsDemo(false);
    setUser(signedIn);
    notifyAuthChange(signedIn);
    return true;
  }, []);

  const signUp = useCallback(async (name: string, email: string) => {
    const created = await createDemoAccount(name, email);
    setIsDemo(false);
    setUser(created);
    notifyAuthChange(created);
    return created;
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setUser(null);
    setIsDemo(false);
    notifyAuthChange(null);
  }, []);

  const startDemo = useCallback(() => {
    const demoUser = { id: "demo-aarav", name: "Aarav", email: "demo@cashronicle.app" };
    setSession(demoUser);
    setUser(demoUser);
    setIsDemo(true);
    notifyAuthChange(demoUser);
  }, []);

  const value = useMemo(() => ({ user, isDemo, isLoading, signIn, signUp, signOut, startDemo }), [user, isDemo, isLoading, signIn, signUp, signOut, startDemo]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCashronicleAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useCashronicleAuth must be used inside AuthProvider");
  return context;
}