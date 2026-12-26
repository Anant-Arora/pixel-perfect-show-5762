import { createFileRoute } from "@tanstack/react-router";
import { verifyRoute } from "@/components/cashronicle/require-session";
import { ProtectedApp } from "@/components/cashronicle/protected-app";

export const Route = createFileRoute("/_protected")({
  ssr: false,
  beforeLoad: verifyRoute,
  component: ProtectedApp,
});
