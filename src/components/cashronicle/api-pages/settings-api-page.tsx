import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { getProfile, saveProfile } from "@/lib/api";
import "./api-pages.css";

const GOAL_OPTIONS = [
  { value: "understand_spending", label: "Understand spending" },
  { value: "reduce_unnecessary_spending", label: "Reduce unnecessary spending" },
  { value: "track_recurring_payments", label: "Track recurring payments" },
  { value: "monitor_monthly_budget", label: "Monitor monthly budget" },
  { value: "improve_saving_habits", label: "Improve saving habits" },
];

export function SettingsApiPage() {
  const [monthlyBudget, setMonthlyBudget] = useState("");
  const [mainGoal, setMainGoal] = useState(GOAL_OPTIONS[0].value);
  const [preferenceNotes, setPreferenceNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void getProfile()
      .then((profile) => {
        if (!active) return;
        if (profile.monthly_budget != null) {
          setMonthlyBudget(String(profile.monthly_budget));
        }
        if (profile.main_goal) {
          setMainGoal(profile.main_goal);
        }
        const notes = profile.preferences?.notes;
        if (typeof notes === "string") {
          setPreferenceNotes(notes);
        }
      })
      .catch((loadError: Error) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const budgetValue = monthlyBudget.trim()
      ? Number(monthlyBudget.replace(/,/g, ""))
      : null;

    if (budgetValue != null && (!Number.isFinite(budgetValue) || budgetValue < 0)) {
      setSaving(false);
      setError("Enter a valid monthly budget, or leave it blank.");
      return;
    }

    try {
      await saveProfile({
        monthly_budget: budgetValue,
        main_goal: mainGoal,
        preferences: preferenceNotes.trim()
          ? { notes: preferenceNotes.trim() }
          : {},
      });
      setMessage("Your settings were saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="cr-content api-stack">
      <section className="api-card">
        <h2>Profile &amp; settings</h2>
        <p className="api-muted">
          Set your monthly budget and goal. Optional notes are returned with your profile for this session.
        </p>

        {loading ? (
          <p className="api-status" data-tone="loading" role="status">
            <LoaderCircle size={16} className="inline animate-spin" aria-hidden /> Loading profile…
          </p>
        ) : null}

        {error ? (
          <p className="api-status" data-tone="error" role="alert">
            {error}
          </p>
        ) : null}

        {message ? (
          <p className="api-status" data-tone="success" role="status">
            {message}
          </p>
        ) : null}

        <form className="api-stack" onSubmit={(event) => void onSubmit(event)}>
          <label className="cr-field">
            <span>Monthly budget</span>
            <PillInput
              inputMode="decimal"
              placeholder="e.g. 25000"
              value={monthlyBudget}
              onChange={(event) => setMonthlyBudget(event.target.value)}
            />
          </label>

          <label className="cr-field">
            <span>Main goal</span>
            <select
              className="cr-input"
              value={mainGoal}
              onChange={(event) => setMainGoal(event.target.value)}
            >
              {GOAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="cr-field">
            <span>Preferences (optional notes)</span>
            <textarea
              className="cr-input"
              rows={3}
              value={preferenceNotes}
              onChange={(event) => setPreferenceNotes(event.target.value)}
              placeholder="e.g. Prefer gentle reminders about dining out."
            />
          </label>

          <PillButton type="submit" disabled={saving || loading}>
            {saving ? "Saving…" : "Save settings"}
          </PillButton>
        </form>
      </section>
    </main>
  );
}
