import { createFileRoute } from "@tanstack/react-router";
import { NudgePage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/nudge")({
  head: () => ({
    meta: [
      { title: "Purchase Nudge — Cashronicle Insight" },
      { name: "description", content: "Account-based purchase reflection and voluntary habits." },
    ],
  }),
  component: NudgePage,
});
