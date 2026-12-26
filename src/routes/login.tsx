import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in to Cashronicle Insight" },
      { name: "description", content: "Return to your Cashronicle Insight demo profile." },
      { property: "og:title", content: "Log in to Cashronicle Insight" },
      { property: "og:description", content: "Return to your Cashronicle Insight demo profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useCashronicleAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const success = await signIn(email, password);
      if (success) await navigate({ to: "/app" });
      else setError("That email or password doesn't match. Please check and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader
        eyebrow="Welcome back"
        title="Pick up where you left off."
        description="Your demo account is ready when you are."
      />
      <form className="cr-form" onSubmit={submit}>
        <Field htmlFor="login-email" label="Email or username">
          <PillInput
            autoComplete="username"
            id="login-email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field htmlFor="login-password" label="Password">
          <span className="cr-input-wrap">
            <PillInput
              autoComplete="current-password"
              id="login-password"
              type={visible ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
            />
            <button
              className="cr-password-toggle"
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </Field>
        <div className="cr-form-links">
          <label className="cr-check-row" style={{ alignItems: "center" }}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            <span>Remember me</span>
          </label>
          <button
            className="cr-link cr-text-button"
            type="button"
            onClick={() => {
              setForgotOpen(true);
              setResetSent(false);
            }}
          >
            Forgot password?
          </button>
        </div>
        {error ? (
          <div className="cr-inline-message" role="alert">
            {error}
          </div>
        ) : null}
        <PillButton className="cr-full" type="submit" disabled={loading}>
          {loading ? "Signing in…" : "Log in"}
        </PillButton>
        <p className="cr-credential-hint">
          Demo sign-in: <strong>demo@cashronicle.app</strong> / <strong>Demo@1234</strong>
        </p>
        <div className="cr-form-links" style={{ justifyContent: "center" }}>
          New here?{" "}
          <Link to="/signup" className="cr-link">
            Create a profile
          </Link>
        </div>
      </form>
      {forgotOpen ? (
        <div
          className="cr-dialog-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setForgotOpen(false);
          }}
        >
          <section
            className="cr-forgot-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title"
          >
            <button
              className="cr-dialog-close"
              type="button"
              aria-label="Close"
              onClick={() => setForgotOpen(false)}
            >
              ×
            </button>
            <h2 id="forgot-title" className="cr-dialog-title">
              Reset your password
            </h2>
            {resetSent ? (
              <p className="cr-auth-description">
                If this email exists, a reset link would be sent. (Demo only)
              </p>
            ) : (
              <form
                className="cr-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  setResetSent(true);
                }}
              >
                <Field htmlFor="reset-email" label="Email">
                  <PillInput
                    autoComplete="email"
                    id="reset-email"
                    type="email"
                    value={resetEmail}
                    onChange={(event) => setResetEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </Field>
                <PillButton className="cr-full" type="submit">
                  Send reset link
                </PillButton>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </AuthLayout>
  );
}
