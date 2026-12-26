import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Cashronicle Insight" },
      { name: "description", content: "Settings page in the Cashronicle Insight demo." },
      { property: "og:title", content: "Settings — Cashronicle Insight" },
      { property: "og:description", content: "Settings page in the Cashronicle Insight demo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});
