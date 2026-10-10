import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/home")({
  head: () => ({ meta: [
    { title: "Home — Cashronicle Insight" },
    { name: "description", content: "A demo overview of your Cashronicle Insight profile." },
    { property: "og:title", content: "Home — Cashronicle Insight" },
    { property: "og:description", content: "A demo overview of your Cashronicle Insight profile." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => import("@/components/cashronicle/protected-app").then(({ requireSession }) => requireSession()),
  component: HomePage,
});