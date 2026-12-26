import { useEffect, type ReactNode } from "react";
import { Outlet, useNavigate } from "@tanstack/react-router";
import { Brand } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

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
        <div className="cr-loading-skeleton" aria-hidden="true">
          <span />
          <span />
        </div>
        <footer className="cr-auth-footnote">Use synthetic data during testing.</footer>
      </div>
    );
  }

  return children ?? <Outlet />;
}
