import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { authenticateDemo, signIn } from "@/services/authentication";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "Log in to Cashronicle" },
    { name: "description", content: "Log in to your Cashronicle Insight prototype account." },
  ] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      // The built-in demo account still works; everything else uses Supabase.
      const isDemoLogin = email.trim().toLowerCase() === "demo@cashronicle.app";
      const user = isDemoLogin ? await authenticateDemo(email, password) : await signIn(email, password);
      if (!user) {
        setError("That email or password doesn't match. Please check and try again.");
        return;
      }
      await navigate({ to: "/home" });
    } catch {
      setError("We couldn't log you in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeader eyebrow="Welcome back" title="Pick up where you left off." description="Log in to see your spending overview." />
      <form className="cr-form" noValidate onSubmit={submit}>
        <Field htmlFor="login-email" label="Email">
          <PillInput autoComplete="email" id="login-email" type="email" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>

        <Field htmlFor="login-password" label="Password">
          <span className="cr-input-wrap">
            <PillInput autoComplete="current-password" id="login-password"
              type={showPassword ? "text" : "password"} value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
            <button className="cr-password-toggle" type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </Field>

        {error ? <span className="cr-field-error" role="alert">{error}</span> : null}

        <PillButton className="cr-full" type="submit" disabled={loading}>
          {loading ? "Logging in…" : "Log in"}
        </PillButton>

        <div className="cr-form-links" style={{ justifyContent: "center" }}>
          New here? <Link to="/signup" className="cr-link">Sign up</Link>
        </div>
        <div className="cr-form-links" style={{ justifyContent: "center", fontSize: 13 }}>
          Demo account: demo@cashronicle.app / Demo@1234
        </div>
      </form>
    </AuthLayout>
  );
}