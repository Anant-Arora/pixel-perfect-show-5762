import { createFileRoute } from "@tanstack/react-router";
import { AskPage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/ask")({
  head: () => ({ meta: [
    { title: "Ask Cashronicle — Cashronicle Insight" },
    { name: "description", content: "Ask Cashronicle page in the demo prototype." },
    { property: "og:title", content: "Ask Cashronicle — Cashronicle Insight" },
    { property: "og:description", content: "Ask Cashronicle page in the demo prototype." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => import("@/components/cashronicle/protected-app").then(({ requireSession }) => requireSession()),
  component: AskPage,
});