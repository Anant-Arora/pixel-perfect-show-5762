import { useEffect, useState, Fragment, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  signIn,
  signOut,
  signUp,
  startDemo,
  onAuthChange,
  invalidate,
  restore,
} from "@/services/authentication";
import { supabase, demoMode } from "@/lib/supabase";
import { getSession, type DemoUser } from "./session";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [isLoading, setLoading] = useState(true);
  const cache = useQueryClient();
  useEffect(() => {
    let owner = getSession()?.id;
    const update = (next: DemoUser | null) => {
      if (!next || next.id !== owner) cache.clear();
      owner = next?.id;
      setUser(next);
      setLoading(false);
    };
    const stop = onAuthChange(update);
    if (demoMode) {
      update(getSession());
      return stop;
    }
    let timer: number | undefined;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        invalidate();
        return;
      }
      if ((event !== "INITIAL_SESSION" || getSession()) && session.user.id !== getSession()?.id)
        invalidate();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void restore(), 0);
    });
    const refresh = () => {
      void restore();
    };
    refresh();
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 60000);
    return () => {
      stop();
      subscription.unsubscribe();
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [cache]);
  return (
    <AuthContext.Provider
      value={{ user, isLoading, isDemo: demoMode, signIn, signUp, signOut, startDemo }}
    >
      <Fragment key={user?.id ?? "guest"}>{children}</Fragment>
    </AuthContext.Provider>
  );
}
