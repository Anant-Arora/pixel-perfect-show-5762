import { createContext, useContext } from "react";
import type { DemoUser } from "./session";
export interface CashronicleAuth {
  user: DemoUser | null;
  isDemo: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<DemoUser | null>;
  signOut: () => Promise<void>;
  startDemo: () => void;
}

export const AuthContext = createContext<CashronicleAuth | null>(null);

export function useCashronicleAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useCashronicleAuth must be used inside AuthProvider");
  return context;
}
