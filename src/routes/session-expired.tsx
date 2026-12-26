import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock3 } from "lucide-react";
import { Brand, PillButton } from "@/components/cashronicle/shared";

export const Route = createFileRoute("/session-expired")({
  head: () => ({
    meta: [
      { title: "Session ended — Cashronicle Insight" },
      { name: "description", content: "Your Cashronicle Insight demo session has ended." },
      { property: "og:title", content: "Session ended — Cashronicle Insight" },
      { property: "og:description", content: "Your Cashronicle Insight demo session has ended." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionExpiredPage,
});

function SessionExpiredPage() {
  return (
    <main className="auth-theme cr-session-wrap">
      <section className="cr-session-card">
        <Brand />
        <span className="cr-session-icon">
          <Clock3 size={22} />
        </span>
        <h1 className="cr-session-title">Your session has ended.</h1>
        <p className="cr-auth-description">Please log in again to continue.</p>
        <PillButton asChild className="cr-full cr-session-button">
          <Link to="/login">Log in again</Link>
        </PillButton>
      </section>
      <footer className="cr-auth-footnote">Prototype using demo data. Not financial advice.</footer>
    </main>
  );
}
