import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSession, onAuthChange, signIn as serviceSignIn, signOut as serviceSignOut, signUp as serviceSignUp } from "@/services/authentication";
import { setSession, type DemoUser } from "@/lib/cashronicle/session";

export interface CashronicleAuth {
  user: DemoUser | null;
  isDemo: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string) => Promise<DemoUser>;
  signOut: () => Promise<void>;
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
    const signedIn = await serviceSignIn(email, password);
    if (!signedIn) return false;
    setIsDemo(false);
    setUser(signedIn);
    return true;
  }, []);

  const signUp = useCallback(async (name: string, email: string) => {
    const created = await serviceSignUp(name, email);
    setIsDemo(false);
    setUser(created);
    return created;
  }, []);

  const signOut = useCallback(async () => {
    await serviceSignOut();
    setUser(null);
    setIsDemo(false);
  }, []);

  const startDemo = useCallback(() => {
    const demoUser = { id: "demo-aarav", name: "Aarav", email: "demo@cashronicle.app" };
    setSession(demoUser);
    setUser(demoUser);
    setIsDemo(true);
  }, []);

  const value = useMemo(() => ({ user, isDemo, isLoading, signIn, signUp, signOut, startDemo }), [user, isDemo, isLoading, signIn, signUp, signOut, startDemo]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCashronicleAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useCashronicleAuth must be used inside AuthProvider");
  return context;
}