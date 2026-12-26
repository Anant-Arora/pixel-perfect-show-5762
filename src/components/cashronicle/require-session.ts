import { redirect } from "@tanstack/react-router";
import { getSession } from "@/lib/cashronicle/session";
import { restore } from "@/services/authentication";
export function requireSession() {
  if (!getSession()) throw redirect({ to: "/login" });
}
export async function verifyRoute() {
  await restore();
  requireSession();
}
