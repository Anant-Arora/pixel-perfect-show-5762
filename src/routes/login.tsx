import { recovery, signOut } from "@/services/authentication";
import { supabase } from "@/lib/supabase";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Log in to Cashronicle Insight" },
      { name: "description", content: "Return to your Cashronicle Insight profile." },
      { property: "og:title", content: "Log in to Cashronicle Insight" },
      { property: "og:description", content: "Return to your Cashronicle Insight profile." },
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
  const reset =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("reset");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(location.search).get("logout") === "local"
      ? "Signed out on this device. Remote revocation could not be confirmed."
      : "",
  );
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (reset) {
        const result = await supabase.auth.updateUser({ password });
        if (result.error) setError("Check your reset link and password.");
        else {
          await signOut();
          window.location.replace("/login");
        }
        return;
      }
      const success = await signIn(email, password);
      if (success) await navigate({ to: "/app" });
      else setError("That email or password doesn't match. Please check and try again.");
    } catch {
      setError("Authentication unavailable. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader
        eyebrow="Welcome back"
        title="Pick up where you left off."
        description="Use your verified email and password."
      />
      <form className="cr-form" onSubmit={submit}>
        {!reset && (
          <Field htmlFor="login-email" label="Email">
            <PillInput
              autoComplete="username"
              id="login-email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </Field>
        )}
        <Field htmlFor="login-password" label={reset ? "New password" : "Password"}>
          <span className="cr-input-wrap">
            <PillInput
              autoComplete={reset ? "new-password" : "current-password"}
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
          {loading ? "Signing in…" : reset ? "Reset password" : "Log in"}
        </PillButton>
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
                If this email exists, check your inbox and open the link in this browser.
              </p>
            ) : (
              <form
                className="cr-form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  try {
                    await recovery(resetEmail);
                    setResetSent(true);
                  } catch {
                    setForgotOpen(false);
                    setError("Unable to send a recovery email.");
                  }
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
