import { createFileRoute } from "@tanstack/react-router";
import { InsightsPage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/insights")({
  head: () => ({ meta: [
    { title: "Insights — Cashronicle Insight" },
    { name: "description", content: "Insights page in the Cashronicle Insight demo." },
    { property: "og:title", content: "Insights — Cashronicle Insight" },
    { property: "og:description", content: "Insights page in the Cashronicle Insight demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => import("@/components/cashronicle/protected-app").then(({ requireSession }) => requireSession()),
  component: InsightsPage,
});