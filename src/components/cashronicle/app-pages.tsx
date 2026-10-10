import { BarChart3, CircleHelp, FileUp, ReceiptText, Settings, Sparkles } from "lucide-react";
import { AppShell } from "@/components/cashronicle/app-shell";
import { EmptyState, HeroCard, Skeleton } from "@/components/cashronicle/shared";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export function HomePage() {
  const { user } = useCashronicleAuth();
  return (
    <AppShell title="Home">
      <main className="cr-content">
        <h2 className="cr-greeting">Good evening, {user?.name ?? "Aarav"}</h2>
        <p className="cr-content-subtitle">A little clarity, at your own pace.</p>
        <HeroCard eyebrow="Your overview" title="Dashboard coming next" />
        <div className="cr-loader-stack"><Skeleton /><Skeleton /></div>
      </main>
    </AppShell>
  );
}

export function UploadPage() {
  return <AppShell title="Upload"><PageEmpty icon={<FileUp size={22} />} title="Upload" /></AppShell>;
}

export function TransactionsPage() {
  return <AppShell title="Transactions"><PageEmpty icon={<ReceiptText size={22} />} title="Transactions" /></AppShell>;
}

export function InsightsPage() {
  return <AppShell title="Insights"><PageEmpty icon={<BarChart3 size={22} />} title="Insights" /></AppShell>;
}

export function AskPage() {
  return <AppShell title="Ask Cashronicle"><PageEmpty icon={<CircleHelp size={22} />} title="Ask Cashronicle" /></AppShell>;
}

export function SettingsPage() {
  return <AppShell title="Settings"><PageEmpty icon={<Settings size={22} />} title="Settings" /></AppShell>;
}

function PageEmpty({ icon, title }: { icon: React.ReactNode; title: string }) {
  return <main className="cr-content"><EmptyState icon={icon} title={title} description="This page is coming soon in the prototype." /><div className="cr-empty-quiet"><Sparkles size={15} />More detail will appear here in a later prototype update.</div></main>;
}