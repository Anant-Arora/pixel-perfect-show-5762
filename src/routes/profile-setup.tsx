import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { getSession } from "@/lib/cashronicle/session";
import { saveDemoProfile, type DemoProfile } from "@/services/user-profile";

export const Route = createFileRoute("/profile-setup")({
  head: () => ({ meta: [{ title: "Set up your Cashronicle profile" }] }),
  component: ProfileSetupPage,
});

const GOALS = [
  "Understand spending",
  "Reduce unnecessary spending",
  "Track recurring payments",
  "Monitor monthly budget",
  "Improve saving habits",
];
const CURRENCIES: DemoProfile["currency"][] = ["INR", "USD", "EUR", "GBP"];

function ProfileSetupPage() {
  const navigate = useNavigate();
  const [name, setName] = useState(getSession()?.name ?? "");
  const [currency, setCurrency] = useState<DemoProfile["currency"]>("INR");
  const [budget, setBudget] = useState("");
  const [goal, setGoal] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await saveDemoProfile({ name, currency, monthlyBudget: budget, mainGoal: goal });
      await navigate({ to: "/home" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't save your profile. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader eyebrow="Almost there" title="Tell us a little about you." description="You can change all of this later in Settings." />
      <form className="cr-form" noValidate onSubmit={save}>
        <Field htmlFor="ps-name" label="Display name">
          <PillInput id="ps-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="How should we address you?" />
        </Field>

        <Field htmlFor="ps-currency" label="Currency">
          <select id="ps-currency" value={currency}
            onChange={(e) => setCurrency(e.target.value as DemoProfile["currency"])}
            style={{ width: "100%", height: 48, borderRadius: 999, padding: "0 18px", border: "1px solid #d8dde3", background: "#fffffb" }}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>

        <Field htmlFor="ps-budget" label="Monthly budget (optional)">
          <PillInput id="ps-budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 30000" />
        </Field>

        <div className="cr-field">
          <label className="cr-label">Main goal</label>
          <div style={{ display: "grid", gap: 8 }}>
            {GOALS.map((g) => (
              <button key={g} type="button" onClick={() => setGoal(g)}
                aria-pressed={goal === g}
                style={{
                  textAlign: "left", padding: "12px 18px", borderRadius: 999, cursor: "pointer",
                  border: goal === g ? "2px solid #e8d226" : "1px solid #d8dde3",
                  background: goal === g ? "#fbf4c4" : "#fffffb",
                }}>
                {g}
              </button>
            ))}
          </div>
        </div>

        {error ? <span className="cr-field-error" role="alert">{error}</span> : null}

        <PillButton className="cr-full" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Continue"}
        </PillButton>
        <PillButton className="cr-full" variant="secondary" type="button" onClick={() => navigate({ to: "/home" })}>
          Skip for now
        </PillButton>
      </form>
    </AuthLayout>
  );
}