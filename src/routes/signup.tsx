import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { AuthHeader, AuthLayout, Field } from "@/components/cashronicle/auth-layout";
import { PillButton, PillInput } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create a Cashronicle profile" },
      { name: "description", content: "Create your Cashronicle Insight account." },
      { property: "og:title", content: "Create a Cashronicle profile" },
      {
        property: "og:description",
        content: "Create your Cashronicle Insight account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});

type SignupValues = { name: string; email: string; password: string; confirm: string };
type SignupField = keyof SignupValues;

function SignupPage() {
  const navigate = useNavigate();
  const { signUp } = useCashronicleAuth();
  const [notice, setNotice] = useState("");
  const [values, setValues] = useState<SignupValues>({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [touched, setTouched] = useState<Partial<Record<SignupField, boolean>>>({});
  const [accepted, setAccepted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const errors: Record<SignupField, string> = {
    name: values.name.trim() ? "" : "Enter your display name.",
    email: !values.email.trim()
      ? "Enter your email address."
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
        ? ""
        : "Enter a valid email address.",
    password: !values.password
      ? "Enter a password."
      : values.password.length < 8
        ? "Use at least 8 characters."
        : !/[a-z]/i.test(values.password) || !/\d/.test(values.password)
          ? "Add at least one letter and one number."
          : "",
    confirm: !values.confirm
      ? "Confirm your password."
      : values.confirm !== values.password
        ? "These passwords do not match."
        : "",
  };
  function update(field: SignupField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || !accepted) return;
    setLoading(true);
    try {
      const user = await signUp(values.name, values.email, values.password);
      if (!user) {
        setNotice("Check your email to confirm your account in this browser.");
        return;
      }
      await navigate({ to: "/profile-setup" });
    } catch {
      setNotice("Could not register. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  function errorFor(field: SignupField) {
    return touched[field] || submitted ? errors[field] : "";
  }

  return (
    <AuthLayout>
      <AuthHeader
        eyebrow="Start with a profile"
        title="Make space for a clearer picture."
        description="Use your email address to verify your account."
      />
      {notice && <p role="status">{notice}</p>}
      <form className="cr-form" noValidate onSubmit={submit}>
        <Field htmlFor="signup-name" label="Display name" error={errorFor("name")}>
          <PillInput
            autoComplete="name"
            id="signup-name"
            value={values.name}
            onBlur={() => setTouched((old) => ({ ...old, name: true }))}
            onChange={(event) => update("name", event.target.value)}
            placeholder="How should we address you?"
          />
        </Field>
        <Field htmlFor="signup-email" label="Email" error={errorFor("email")}>
          <PillInput
            autoComplete="email"
            id="signup-email"
            type="email"
            value={values.email}
            onBlur={() => setTouched((old) => ({ ...old, email: true }))}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field htmlFor="signup-password" label="Password" error={errorFor("password")}>
          <span className="cr-input-wrap">
            <PillInput
              autoComplete="new-password"
              id="signup-password"
              type={showPassword ? "text" : "password"}
              value={values.password}
              onBlur={() => setTouched((old) => ({ ...old, password: true }))}
              onChange={(event) => update("password", event.target.value)}
              placeholder="At least 8 characters"
            />
            <button
              className="cr-password-toggle"
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </Field>
        <Field htmlFor="signup-confirm" label="Confirm password" error={errorFor("confirm")}>
          <span className="cr-input-wrap">
            <PillInput
              autoComplete="new-password"
              id="signup-confirm"
              type={showConfirm ? "text" : "password"}
              value={values.confirm}
              onBlur={() => setTouched((old) => ({ ...old, confirm: true }))}
              onChange={(event) => update("confirm", event.target.value)}
              placeholder="Enter it one more time"
            />
            <button
              className="cr-password-toggle"
              type="button"
              aria-label={showConfirm ? "Hide password" : "Show password"}
              onClick={() => setShowConfirm(!showConfirm)}
            >
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </Field>
        <div className="cr-field">
          <label className="cr-check-row">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span>
              I understand this is a prototype and I will not upload real sensitive financial data.
            </span>
          </label>
          {submitted && !accepted ? (
            <span className="cr-field-error" role="alert">
              Please confirm before continuing.
            </span>
          ) : null}
        </div>
        <PillButton className="cr-full" type="submit" disabled={loading}>
          {loading ? "Creating your profile…" : "Continue"}
        </PillButton>
        <div className="cr-form-links" style={{ justifyContent: "center" }}>
          Already have an account?{" "}
          <Link to="/login" className="cr-link">
            Log in
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
