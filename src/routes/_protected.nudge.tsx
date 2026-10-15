import { createFileRoute } from "@tanstack/react-router";
import { NudgePage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/nudge")({
  head: () => ({
    meta: [
      { title: "Purchase Nudge — Cashronicle Insight" },
      { name: "description", content: "Optional purchase nudge based on your uploaded summary." },
    ],
  }),
  component: NudgePage,
});
