import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { AuthHeader, AuthLayout } from "@/components/cashronicle/auth-layout";
import { Brand, PillButton } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Welcome to Cashronicle Insight" },
      {
        name: "description",
        content: "Explore a calm, demo-only way to understand your spending patterns.",
      },
      { property: "og:title", content: "Welcome to Cashronicle Insight" },
      {
        property: "og:description",
        content: "Explore a calm, demo-only way to understand your spending patterns.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WelcomePage,
});

function WelcomePage() {
  const navigate = useNavigate();
  const { user, startDemo } = useCashronicleAuth();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (user) void navigate({ to: "/app" });
    const timer = window.setTimeout(() => setLoading(false), 400);
    return () => window.clearTimeout(timer);
  }, [navigate, user]);

  if (loading)
    return (
      <div className="cr-loading-screen">
        <Brand />
        <p className="cr-auth-description">A little clarity, at your own pace.</p>
        <footer className="cr-auth-footnote">
          Prototype using demo data. Not financial advice.
        </footer>
      </div>
    );

  return (
    <AuthLayout note="This is a prototype that uses demo data. It is not a bank, a financial advisor, or a production system.">
      <AuthHeader
        eyebrow="A calmer view of your money"
        title="Understand your spending better."
        description="Upload your transactions, explore spending patterns, and ask questions about your data. You stay in control."
      />
      <div className="cr-form">
        <PillButton asChild className="cr-full">
          <Link to="/signup">
            Get started <ArrowRight size={16} />
          </Link>
        </PillButton>
        <PillButton
          className="cr-full"
          variant="secondary"
          type="button"
          onClick={() => {
            startDemo();
            void navigate({ to: "/app" });
          }}
        >
          View demo <Sparkles size={16} />
        </PillButton>
        <div className="cr-form-links" style={{ justifyContent: "center" }}>
          Already have a demo account?{" "}
          <Link className="cr-link" to="/login">
            Log in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
