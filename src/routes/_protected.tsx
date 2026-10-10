import { createFileRoute } from "@tanstack/react-router";
import { ProtectedApp } from "@/components/cashronicle/protected-app";

export const Route = createFileRoute("/_protected")({
  ssr: false,
  component: ProtectedApp,
});