import { createFileRoute, redirect } from "@tanstack/react-router";
import { verifyRoute } from "@/components/cashronicle/require-session";

export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: async () => {
    await verifyRoute();
    throw redirect({ to: "/home" });
  },
  head: () => ({
    meta: [
      { title: "Cashronicle Insight" },
      { name: "description", content: "Explore your Cashronicle Insight demo overview." },
      { property: "og:title", content: "Cashronicle Insight" },
      { property: "og:description", content: "Explore your Cashronicle Insight demo overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
