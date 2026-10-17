export type Bucket = "day" | "week";

export const inr = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

const pad = (n: number) => String(n).padStart(2, "0");

export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function dayHeading(iso: string): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (iso === toIso(today)) return "Today";
  if (iso === toIso(yesterday)) return "Yesterday";
  return parseDate(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function longDate(iso: string): string {
  return parseDate(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function bucketKey(iso: string, mode: Bucket): string {
  if (mode === "day") return iso;
  const d = parseDate(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // weeks start on Monday
  return toIso(d);
}

export function bucketLabel(key: string, mode: Bucket): string {
  const d = parseDate(key);
  return mode === "day" ? String(d.getDate()) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function bucketTitle(key: string, mode: Bucket): string {
  const d = parseDate(key);
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return mode === "day" ? label : `Week of ${label}`;
}

const COLORS = ["#E8E21A", "#27B59A", "#F5A524", "#7FD18A", "#8FB8FF", "#C9A7FF"];

export function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[hash % COLORS.length] ?? "#27B59A";
}

export const initial = (name: string) => (name.trim().charAt(0) || "?").toUpperCase();