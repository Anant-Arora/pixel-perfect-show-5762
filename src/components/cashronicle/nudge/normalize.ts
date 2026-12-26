export type Verdict = "go_ahead" | "think_twice" | "skip" | "unknown";

export interface NudgeView {
  verdict: Verdict;
  message: string;
  evidence: string[];
  confidence: "low" | "medium" | "high" | null;
  source: string | null;
}

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(...values: unknown[]): string {
  for (const v of values) if (typeof v === "string" && v.trim()) return v.trim();
  return "";
}

// Reads the response defensively, so it works whatever your backend calls its fields.
export function normalizeNudge(raw: unknown): NudgeView {
  const root: Obj = isObj(raw) ? raw : {};
  const inner: Obj = isObj(root["nudge"]) ? (root["nudge"] as Obj) : root;

  const verdictRaw = firstString(inner["verdict"], root["verdict"]);
  const verdict: Verdict =
    verdictRaw === "go_ahead" || verdictRaw === "think_twice" || verdictRaw === "skip"
      ? verdictRaw
      : "unknown";

  const message = firstString(
    inner["nudge"],
    inner["reason"],
    inner["message"],
    root["nudge"],
    root["reason"],
    root["message"],
  );

  const evidenceRaw = inner["evidence"] ?? root["evidence"];
  const evidence: string[] = Array.isArray(evidenceRaw)
    ? evidenceRaw
        .map((item) => {
          if (typeof item === "string") return item;
          if (isObj(item)) return firstString(item["fact"], item["text"], item["detail"]);
          return "";
        })
        .filter(Boolean)
    : [];

  const c = inner["confidence"] ?? root["confidence"];
  let confidence: NudgeView["confidence"] = null;
  if (typeof c === "number") confidence = c < 0.4 ? "low" : c < 0.7 ? "medium" : "high";
  else if (c === "low" || c === "medium" || c === "high") confidence = c;

  const source = firstString(root["source"], inner["source"]) || null;

  return { verdict, message, evidence, confidence, source };
}
