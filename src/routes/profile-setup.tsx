import { verifyRoute } from "@/components/cashronicle/require-session";
import { ProtectedApp } from "@/components/cashronicle/protected-app";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, IndianRupee, PiggyBank, Repeat2, Sparkles, Target, Wallet } from "lucide-react";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import { getDemoProfile, saveDemoProfile } from "@/services/user-profile";

export const Route = createFileRoute("/profile-setup")({
  head: () => ({
    meta: [
      { title: "Set up your Cashronicle profile" },
      {
        name: "description",
        content: "Choose the preferences for your Cashronicle Insight profile.",
      },
      { property: "og:title", content: "Set up your Cashronicle profile" },
      {
        property: "og:description",
        content: "Choose the preferences for your Cashronicle Insight profile.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  beforeLoad: verifyRoute,
  component: () => (
    <ProtectedApp>
      <ProfileSetupPage />
    </ProtectedApp>
  ),
});

const goals = [
  { label: "Understand spending", icon: Sparkles },
  { label: "Reduce unnecessary spending", icon: Target },
  { label: "Track recurring payments", icon: Repeat2 },
  { label: "Monitor monthly budget", icon: Wallet },
  { label: "Improve saving habits", icon: PiggyBank },
];

function ProfileSetupPage() {
  const navigate = useNavigate();
  const { user } = useCashronicleAuth();
  const existing = getDemoProfile();
  const [name, setName] = useState(existing?.name ?? user?.name ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "INR");
  const [budget, setBudget] = useState(existing?.monthlyBudget ?? "");
  const [goal, setGoal] = useState(existing?.mainGoal ?? "Understand spending");
  const [loading, setLoading] = useState(false);

  async function continueToApp() {
    setLoading(true);
    try {
      await saveDemoProfile({ name, currency, monthlyBudget: budget, mainGoal: goal });
      await navigate({ to: "/app" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader
        eyebrow="A few details, if you like"
        title="Make this view your own."
        description="Use synthetic values only. You can change these preferences in Settings."
      />
      <form
        className="cr-form"
        onSubmit={(event) => {
          event.preventDefault();
          void continueToApp();
        }}
      >
        <Field htmlFor="profile-name" label="Display name">
          <PillInput
            id="profile-name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />
        </Field>
        <div className="cr-profile-grid">
          <Field htmlFor="profile-currency" label="Currency">
            <select
              id="profile-currency"
              className="cr-input cr-select-light"
              value={currency}
              onChange={(event) => {
                const code = event.target.value;
                if (code === "INR" || code === "USD" || code === "EUR" || code === "GBP")
                  setCurrency(code);
              }}
            >
              <option value="INR">INR — Indian rupee</option>
              <option value="USD">USD — US dollar</option>
              <option value="EUR">EUR — Euro</option>
              <option value="GBP">GBP — British pound</option>
            </select>
          </Field>
          <Field htmlFor="profile-budget" label="Monthly budget (optional)">
            <span className="cr-input-wrap">
              <PillInput
                id="profile-budget"
                type="number"
                min="0"
                inputMode="decimal"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="Leave blank to skip"
              />
              <IndianRupee className="cr-input-suffix" size={15} />
            </span>
          </Field>
        </div>
        <fieldset className="cr-goals-fieldset">
          <legend className="cr-label">What would you most like to focus on?</legend>
          <div className="cr-profile-grid">
            {goals.map(({ label, icon: Icon }) => (
              <button
                className="cr-goal"
                key={label}
                type="button"
                aria-pressed={goal === label}
                onClick={() => setGoal(label)}
              >
                <Icon size={17} />
                <span>{label}</span>
                {goal === label ? <Check className="cr-goal-check" size={15} /> : null}
              </button>
            ))}
          </div>
        </fieldset>
        <PillButton className="cr-full" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Continue"}
        </PillButton>
        <div className="cr-form-links" style={{ justifyContent: "center" }}>
          <Link to="/app" className="cr-link">
            Skip for now
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
