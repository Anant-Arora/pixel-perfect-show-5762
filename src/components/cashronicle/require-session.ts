import { redirect } from "@tanstack/react-router";
import { getSession } from "@/services/authentication";
export function requireSession() {
  if (!getSession()) throw redirect({ to: "/login" });
}
