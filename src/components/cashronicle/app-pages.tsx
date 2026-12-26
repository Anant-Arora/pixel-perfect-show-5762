import { AppShell } from "./app-shell";
export function HomePage() {
  return <AppShell initial="Overview" />;
}
export function UploadPage() {
  return <AppShell initial="Import" />;
}
export function TransactionsPage() {
  return <AppShell initial="Transactions" />;
}
export function InsightsPage() {
  return <AppShell initial="Insights" />;
}
export function AskPage() {
  return <AppShell initial="Assistant" />;
}
export function SettingsPage() {
  return <AppShell initial="Settings" />;
}
export function NudgePage() {
  return <AppShell initial="Reflection" />;
}
