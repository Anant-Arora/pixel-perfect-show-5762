import { BarChart3, CircleHelp, FileUp, ReceiptText, Settings } from "lucide-react";
import { AppShell } from "@/components/cashronicle/app-shell";
import { EmptyState } from "@/components/cashronicle/shared";
import { HomeScreen } from "@/components/cashronicle/home/home-screen";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import type { ReactNode } from "react";


export function HomePage() {
  const { user } = useCashronicleAuth();

  return (
    <AppShell title="Home">
      <main className="cr-content hm-wide">
        <HomeScreen name={user?.name ?? ""} />
      </main>
    </AppShell>
  );
}


export function UploadPage() {
  return (
    <AppShell title="Upload">
      <PageEmpty
        icon={<FileUp size={22} />}
        title="Upload"
      />
    </AppShell>
  );
}


export function TransactionsPage() {
  return (
    <AppShell title="Transactions">
      <PageEmpty
        icon={<ReceiptText size={22} />}
        title="Transactions"
      />
    </AppShell>
  );
}


export function InsightsPage() {
  return (
    <AppShell title="Insights">
      <PageEmpty
        icon={<BarChart3 size={22} />}
        title="Insights"
      />
    </AppShell>
  );
}


export function AskPage() {
  return (
    <AppShell title="Ask Cashronicle">
      <PageEmpty
        icon={<CircleHelp size={22} />}
        title="Ask Cashronicle"
      />
    </AppShell>
  );
}


export function SettingsPage() {
  return (
    <AppShell title="Settings">
      <PageEmpty
        icon={<Settings size={22} />}
        title="Settings"
      />
    </AppShell>
  );
}


function PageEmpty({
  icon,
  title,
}: {
  icon: ReactNode;
  title: string;
}) {
  return (
    <main className="cr-content">
      <EmptyState
        icon={icon}
        title={title}
        description="This page is coming soon in the prototype."
      />
    </main>
  );
}