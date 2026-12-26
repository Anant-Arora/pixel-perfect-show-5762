import type { ButtonProps } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowRight, ChevronRight, CircleDollarSign } from "lucide-react";
import type { ReactNode } from "react";

export function Brand({ interior = false }: { interior?: boolean }) {
  return (
    <span className={`cr-brand${interior ? " cr-app-brand" : ""}`}>
      <span className="cr-brand-mark" aria-hidden="true">
        <CircleDollarSign size={19} strokeWidth={2.3} />
      </span>
      <span>Cashronicle</span>
    </span>
  );
}

type PillVariant = "primary" | "secondary" | "ghost";
type PillButtonProps = Omit<ButtonProps, "variant"> & { variant?: PillVariant };

export function PillButton({ className = "", variant = "primary", ...props }: PillButtonProps) {
  const style =
    variant === "primary"
      ? "cr-button-primary"
      : variant === "secondary"
        ? "cr-button-secondary"
        : "cr-button-ghost";
  return <Button className={`cr-button ${style} ${className}`} {...props} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`cr-skeleton-row ${className}`}>{children}</section>;
}

export function HeroCard({ title, eyebrow }: { title: string; eyebrow: string }) {
  return (
    <section className="cr-hero-card">
      <div className="cr-hero-content">
        <div className="cr-hero-eyebrow">{eyebrow}</div>
        <h2 className="cr-hero-title">{title}</h2>
      </div>
    </section>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="cr-demo-badge">{children}</span>;
}

export function StatusBadge({ children }: { children: ReactNode }) {
  return (
    <Chip>
      <span className="cr-demo-dot" aria-hidden="true" />
      {children}
    </Chip>
  );
}

export function PillInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`cr-input ${props.className ?? ""}`} />;
}

export function ListRow({
  icon,
  label,
  action,
}: {
  icon: ReactNode;
  label: string;
  action?: ReactNode;
}) {
  return (
    <div className="cr-skeleton-row">
      <span className="cr-avatar">{icon}</span>
      <span className="cr-user-name">{label}</span>
      {action ?? <ChevronRight size={17} />}
    </div>
  );
}

export function EmptyState({
  title = "Coming soon",
  description = "This page is coming soon in the prototype.",
  icon,
}: {
  title?: string;
  description?: string;
  icon: ReactNode;
}) {
  return (
    <section className="cr-empty-state">
      <span className="cr-empty-icon">{icon}</span>
      <h2 className="cr-empty-title">{title}</h2>
      <p className="cr-empty-copy">{description}</p>
    </section>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="cr-empty-state">
      <span className="cr-empty-icon">
        <AlertCircle size={22} />
      </span>
      <h2 className="cr-empty-title">This service is temporarily unavailable</h2>
      <p className="cr-empty-copy">Your demo information is still here. You can try again.</p>
      <PillButton type="button" onClick={onRetry}>
        Retry <ArrowRight size={16} />
      </PillButton>
    </section>
  );
}

export function Skeleton() {
  return (
    <div className="cr-skeleton-row" aria-label="Loading demo information">
      <span className="cr-skeleton-icon" />
      <span className="cr-skeleton-copy">
        <span className="cr-skeleton-line" />
        <span className="cr-skeleton-line" />
      </span>
    </div>
  );
}
