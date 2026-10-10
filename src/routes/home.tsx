import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSession } from "@/lib/cashronicle/session";
import { restoreSession } from "@/services/authentication";

export const Route = createFileRoute("/home")({
  head: () => ({ meta: [{ title: "Home | Cashronicle Insight" }] }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState<string | null>(getSession()?.name ?? null);

  useEffect(() => {
    if (getSession()) return;
    // After a page refresh the in-memory session is empty, so check Supabase.
    restoreSession().then((user) => {
      if (user) setName(user.name);
      else void navigate({ to: "/login" });
    });
  }, [navigate]);

  if (!name) return <div style={{ padding: 32 }}>Loading…</div>;

  return (
    <div style={{ minHeight: "100vh", background: "#12161c", color: "white", padding: 32 }}>
      <h1 style={{ fontSize: 32, fontWeight: 700 }}>Good evening, {name}</h1>
      <p style={{ marginTop: 8, opacity: 0.7 }}>Dashboard coming soon.</p>
      <p style={{ marginTop: 24, fontSize: 13, opacity: 0.6 }}>Prototype using demo data. Not financial advice.</p>
    </div>
  );
}