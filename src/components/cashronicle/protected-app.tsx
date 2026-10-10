import { useEffect, type ReactNode } from "react";
import { Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { Brand } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import { getSession } from "@/services/authentication";

export function ProtectedApp({ children }: { children?: ReactNode }) {
  const { user, isLoading } = useCashronicleAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !user) void navigate({ to: "/login", replace: true });
  }, [isLoading, navigate, user]);

  if (isLoading || !user) {
    return (
      <div className="cr-loading-screen" role="status" aria-live="polite">
        <Brand />
        <div className="cr-loading-skeleton" aria-hidden="true"><span /><span /></div>
        <footer className="cr-auth-footnote">Prototype using demo data. Not financial advice.</footer>
      </div>
    );
  }

  return children ?? <Outlet />;
}

export function requireSession() {
  if (!getSession()) throw redirect({ to: "/login" });
}