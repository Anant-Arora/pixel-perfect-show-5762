import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireSession } from "@/components/cashronicle/protected-app";

export const Route = createFileRoute("/_protected")({
  ssr: false,
  beforeLoad: () => requireSession(),
  component: () => <Outlet />,
});