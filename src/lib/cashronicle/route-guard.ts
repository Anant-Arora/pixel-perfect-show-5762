import { redirect } from "@tanstack/react-router";
import { getSession } from "@/lib/cashronicle/session";

export function requireDemoSession() {
  if (!getSession()) throw redirect({ to: "/login" });
}
