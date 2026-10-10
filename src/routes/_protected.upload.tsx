import { createFileRoute } from "@tanstack/react-router";
import { UploadPage } from "@/components/cashronicle/app-pages";

export const Route = createFileRoute("/_protected/upload")({
  head: () => ({ meta: [
    { title: "Upload — Cashronicle Insight" },
    { name: "description", content: "Upload page in the Cashronicle Insight demo." },
    { property: "og:title", content: "Upload — Cashronicle Insight" },
    { property: "og:description", content: "Upload page in the Cashronicle Insight demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => import("@/components/cashronicle/protected-app").then(({ requireSession }) => requireSession()),
  component: UploadPage,
});