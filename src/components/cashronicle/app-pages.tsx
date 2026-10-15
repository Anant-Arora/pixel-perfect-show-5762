import { AppShell } from "@/components/cashronicle/app-shell";
import { AskApiPage } from "@/components/cashronicle/api-pages/ask-api-page";
import { InsightsApiPage } from "@/components/cashronicle/api-pages/insights-api-page";
import { NudgeApiPage } from "@/components/cashronicle/api-pages/nudge-api-page";
import { SettingsApiPage } from "@/components/cashronicle/api-pages/settings-api-page";
import { UploadApiPage } from "@/components/cashronicle/api-pages/upload-api-page";
import { HomeScreen } from "@/components/cashronicle/home/home-screen";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/cashronicle/shared";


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
      <UploadApiPage />
    </AppShell>
  );
}


export function TransactionsPage() {
  return (
    <AppShell title="Transactions">
      <main className="cr-content">
        <EmptyState
          icon={<ReceiptText size={22} />}
          title="Transactions"
          description="Transaction history from uploads will appear here in a later step."
        />
      </main>
    </AppShell>
  );
}


export function InsightsPage() {
  return (
    <AppShell title="Insights">
      <InsightsApiPage />
    </AppShell>
  );
}


export function AskPage() {
  return (
    <AppShell title="Ask Cashronicle">
      <AskApiPage />
    </AppShell>
  );
}


export function SettingsPage() {
  return (
    <AppShell title="Settings">
      <SettingsApiPage />
    </AppShell>
  );
}


export function NudgePage() {
  return (
    <AppShell title="Purchase Nudge">
      <NudgeApiPage />
    </AppShell>
  );
}
