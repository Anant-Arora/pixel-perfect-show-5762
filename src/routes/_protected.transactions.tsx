import { createFileRoute } from "@tanstack/react-router";
import { TransactionsPage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/transactions")({
  head: () => ({ meta: [
    { title: "Transactions — Cashronicle Insight" },
    { name: "description", content: "Transactions page in the Cashronicle Insight demo." },
    { property: "og:title", content: "Transactions — Cashronicle Insight" },
    { property: "og:description", content: "Transactions page in the Cashronicle Insight demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => import("@/components/cashronicle/protected-app").then(({ requireSession }) => requireSession()),
  component: TransactionsPage,
});