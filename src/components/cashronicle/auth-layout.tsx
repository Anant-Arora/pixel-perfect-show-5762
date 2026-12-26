import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "@/components/cashronicle/shared";

export function AuthLayout({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <main className="auth-theme cr-auth-layout">
      <section className="cr-auth-main">
        <Brand />
        <div className="cr-auth-center">{children}</div>
        {note ? <p className="cr-prototype-note">{note}</p> : null}
        <footer className="cr-auth-footnote">
          Prototype using demo data. Not financial advice.
        </footer>
      </section>
      <aside className="cr-showcase" aria-label="Cashronicle demo preview">
        <div className="cr-showcase-content">
          <div className="cr-glass-card">
            <div className="cr-glass-label">A quiet nudge, when you want one</div>
            <div className="cr-glass-text">Possible recurring payment: review when you like</div>
            <div className="cr-glass-label" style={{ marginTop: 14, opacity: 0.75 }}>
              A note for you <ArrowUpRight size={15} style={{ verticalAlign: "middle" }} />
            </div>
          </div>
          <div className="cr-glass-card">
            <div className="cr-glass-label">Your monthly overview</div>
            <div className="cr-glass-text">A clearer view, at your own pace.</div>
            <div className="cr-sparkline" aria-label="Example spending summary">
              {[34, 59, 42, 72, 51, 84, 63, 96, 72].map((height, index) => (
                <span key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}

export function AuthHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="cr-auth-copy">
      {eyebrow ? <div className="cr-auth-eyebrow">{eyebrow}</div> : null}
      <h1 className="cr-auth-title">{title}</h1>
      {description ? <p className="cr-auth-description">{description}</p> : null}
    </header>
  );
}

export function Field({
  label,
  error,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="cr-field">
      <label className="cr-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <span className="cr-field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
