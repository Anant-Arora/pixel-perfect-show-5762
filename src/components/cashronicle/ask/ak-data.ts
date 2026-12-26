import { supabase } from "@/lib/supabase";
import type { Stats } from "@/components/cashronicle/insights/in-data";
import { inr } from "@/components/cashronicle/transactions/tx-utils";

export const OUT_OF_SCOPE =
  "I can answer questions about the transaction data you uploaded, but I do not have enough information to answer that question.";

export interface Answer {
  answer: string;
  facts: string[];
  reading: string;
  perspective: string;
  clarification: string;
  safety: string;
  demo: boolean;
}

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  answer?: Answer | undefined;
  animate?: boolean | undefined;
  error?: boolean | undefined;
  retryOf?: string | undefined;
}

export interface Conversation {
  id: string;
  title: string;
  at: string;
  messages: ChatMsg[];
}

export interface Suggestion {
  title: string;
  question: string;
}

export type Fb = "helpful" | "not_relevant";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function str(o: Obj, ...keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function strList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const item of v) {
    if (typeof item === "string") {
      if (item.trim()) out.push(item.trim());
    } else if (isObj(item)) {
      const t = str(item, "fact", "text", "detail");
      if (t) out.push(t);
    }
  }
  return out;
}

// Reads the /ask response without assuming exact field names.
export function normalizeAnswer(raw: unknown, demo = false): Answer {
  const root: Obj = isObj(raw) ? raw : {};
  return {
    answer: str(root, "answer", "message", "text"),
    facts: strList(root["data_facts"]),
    reading: str(root, "interpretation"),
    perspective: str(root, "general_perspective"),
    clarification: root["needs_clarification"] === true ? str(root, "clarification_question") : "",
    safety: str(root, "safety_note"),
    demo,
  };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// Scripted answers for the demo profile, computed from the demo transactions.
export function demoAnswer(question: string, s: Stats): Answer {
  const q = question.toLowerCase();
  const has = (re: RegExp) => re.test(q);
  const base: Answer = {
    answer: "",
    facts: [],
    reading: "",
    perspective: "",
    clarification: "",
    safety: "",
    demo: true,
  };
  const top = s.topCategory;
  const merchant = s.merchants[0];

  if (has(/invest|mutual fund|stock|crypto|\btax\b|loan|\bemi\b|insurance|credit score/)) {
    return {
      ...base,
      answer:
        "That goes beyond what I can responsibly advise on. I can only help with what your uploaded statement shows.",
      perspective:
        "In general, investing, tax, loans and insurance depend on personal circumstances such as goals, income and commitments. Many people find it useful to read official information and compare options before deciding.",
      safety:
        "This is general information, not personal advice. For decisions about investments, tax, loans or insurance, please speak to a qualified professional.",
    };
  }

  if (s.count === 0 || s.spent <= 0 || !top) {
    return {
      ...base,
      answer: "There is no spending data loaded yet, so I can't answer that from your statement.",
    };
  }

  const cat = s.categories.find((c) => c.name !== "Other" && q.includes(c.name.toLowerCase()));
  if (cat) {
    return {
      ...base,
      answer: `You spent ${inr(cat.total)} on ${cat.name}, across ${cat.count} ${plural(cat.count, "transaction", "transactions")}.`,
      facts: [`${cat.name} is ${cat.pct}% of your total spending of ${inr(s.spent)}.`],
      reading:
        cat.name === top.name
          ? "This is your largest category."
          : `Your largest category is ${top.name}.`,
    };
  }

  if (has(/weekend|weekday/)) {
    return {
      ...base,
      answer: `About ${s.weekendShare}% of your spending happened on weekends.`,
      facts: [`Calculated from the dates of your ${s.count} transactions.`],
      reading:
        s.weekendShare >= 40
          ? "That is a fairly large share for two days of the week."
          : "Most of your spending falls on weekdays.",
    };
  }

  if (has(/recurring|subscription|repeat/)) {
    if (s.recurring.length === 0) {
      return {
        ...base,
        answer: "No payments look recurring in this data.",
        reading: "That can change as more months are added.",
      };
    }
    return {
      ...base,
      answer: `${s.recurring.length} ${plural(s.recurring.length, "payment looks", "payments look")} recurring.`,
      facts: s.recurring.map((r) => `${r.merchant}: about ${inr(r.amount)}, looks ${r.frequency}.`),
      reading: "These are possible patterns. Whether to keep any of them is up to you.",
    };
  }

  if (has(/review|unusual|large|biggest purchase|stand out|expensive/)) {
    if (s.review.length === 0) {
      return {
        ...base,
        answer: "Nothing stands out. No transaction is unusually large compared with the rest.",
      };
    }
    return {
      ...base,
      answer: `${s.review.length} ${plural(s.review.length, "purchase", "purchases")} may be worth a quick look.`,
      facts: s.review
        .slice(0, 3)
        .map((r) => `${inr(r.amount)} at ${r.merchant} on ${r.date} (${r.category}).`),
      reading:
        "These are larger than your usual spending in their category. They may be completely fine.",
    };
  }

  if (has(/compare|increase|decrease|trend|previous|last month|changed|change/)) {
    const last = s.monthTotals[s.monthTotals.length - 1];
    const prev = s.monthTotals[s.monthTotals.length - 2];
    if (!last || !prev || prev.total <= 0) {
      return {
        ...base,
        answer: "Your data covers only one month, so I can't compare months yet.",
        facts: [`Spending in the data: ${inr(s.spent)}.`],
        perspective: "Upload another month and I can show how your spending changed.",
      };
    }
    const pct = Math.round(((last.total - prev.total) / prev.total) * 100);
    return {
      ...base,
      answer: `Spending was ${inr(last.total)} in the latest month and ${inr(prev.total)} in the month before.`,
      reading: `That is ${Math.abs(pct)}% ${pct >= 0 ? "higher" : "lower"}. The latest month may be partial, so treat it as a rough comparison.`,
    };
  }

  if (has(/merchant|store|shop|who got|received the most/)) {
    return {
      ...base,
      answer: merchant ? `You spent the most at ${merchant.name}.` : "No merchants to show yet.",
      facts: s.merchants
        .slice(0, 3)
        .map(
          (m) =>
            `${m.name}: ${inr(m.total)} over ${m.visits} ${plural(m.visits, "visit", "visits")}.`,
        ),
      reading: "These are simple totals from your statement.",
    };
  }

  if (has(/saving|save|budget|reduce|cut|spend less/)) {
    return {
      ...base,
      answer: "Here is what your statement shows that may help you think about it.",
      facts: [
        `${top.name} is your largest category at ${top.pct}% of spending.`,
        s.recurring.length
          ? `${s.recurring.length} ${plural(s.recurring.length, "payment looks", "payments look")} recurring.`
          : "No recurring payments were flagged.",
      ],
      perspective:
        "Common ideas people try include reviewing subscriptions they no longer use, setting a monthly limit for the category they spend most on, and checking their spending once a week. None of these is specific to you, so choose what fits.",
    };
  }

  if (has(/most|highest|biggest|where|top/)) {
    return {
      ...base,
      answer: `${top.name} is your largest category at ${top.pct}% of spending${merchant ? `, and you spent the most at ${merchant.name}` : ""}.`,
      facts: s.categories.slice(0, 3).map((c) => `${c.name}: ${inr(c.total)} (${c.pct}%)`),
      reading:
        "These are totals from your statement. Whether any of it is more than you would like is your call.",
    };
  }

  if (has(/how much|spend|spent|total/)) {
    return {
      ...base,
      answer: `Across ${s.count} transactions you spent ${inr(s.spent)}${s.received > 0 ? ` and received ${inr(s.received)}` : ""}.`,
      facts: [`Largest category: ${top.name} (${inr(top.total)}, ${top.pct}%).`],
    };
  }

  return { ...base, answer: OUT_OF_SCOPE };
}

export function buildSuggestions(s: Stats, hasData: boolean): Suggestion[] {
  const list: Suggestion[] = [
    { title: "Biggest spending", question: "Where did I spend the most?" },
  ];
  list.push(
    hasData && s.recurring.length
      ? { title: "Recurring payments", question: "Which payments look recurring?" }
      : { title: "Top merchants", question: "Which merchants received the most money?" },
  );
  list.push(
    hasData && s.review.length
      ? { title: "Worth a look", question: "What should I review?" }
      : hasData && s.topCategory
        ? {
            title: `${s.topCategory.name} spending`,
            question: `How much did I spend on ${s.topCategory.name.toLowerCase()}?`,
          }
        : { title: "What to review", question: "What should I review?" },
  );
  list.push(
    hasData && s.months.length >= 2
      ? { title: "Month to month", question: "Did my spending change compared with last month?" }
      : { title: "Saving habits", question: "How can I build better saving habits?" },
  );
  return list;
}

const FOLLOW_POOL = [
  "Which merchants received the most money?",
  "What should I review?",
  "Which payments look recurring?",
  "How much of my spending is on weekends?",
  "How can I build better saving habits?",
  "Where did I spend the most?",
];

// Simple rules, not another AI call, so it costs no quota.
export function followUps(asked: string[]): string[] {
  const used = asked.map((a) => a.trim().toLowerCase());
  const fresh = FOLLOW_POOL.filter((p) => !used.includes(p.toLowerCase()));
  const start = asked.length % Math.max(1, fresh.length);
  return [...fresh.slice(start), ...fresh.slice(0, start)].slice(0, 3);
}

// ---- Feedback, stored on this device only ----
const FB_KEY = "cr-chat-feedback";

export function loadFeedback(): Record<string, Fb> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FB_KEY) ?? "{}");
    const out: Record<string, Fb> = {};
    if (isObj(parsed)) {
      for (const [k, v] of Object.entries(parsed)) {
        if (v === "helpful" || v === "not_relevant") out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveFeedback(map: Record<string, Fb>) {
  try {
    localStorage.setItem(FB_KEY, JSON.stringify(map));
  } catch {
    /* storage can be unavailable */
  }
}

// ---- History, read from the saved chat_messages rows (the user's own, via RLS) ----
const GAP_MS = 30 * 60 * 1000;

interface Row {
  id: string;
  at: string;
  msg: ChatMsg;
}

function toRow(raw: unknown): Row | null {
  if (!isObj(raw)) return null;
  const id = str(raw, "id");
  const at = str(raw, "created_at");
  const content = typeof raw["content"] === "string" ? (raw["content"] as string) : "";
  if (!id || !at) return null;

  if (raw["role"] !== "assistant") {
    return content.trim() ? { id, at, msg: { id, role: "user", text: content } } : null;
  }

  const structured = raw["structured"];
  const base = isObj(structured) ? normalizeAnswer(structured) : undefined;
  const answer = base ? { ...base, answer: base.answer || content } : undefined;
  const usable =
    answer && (answer.answer || answer.facts.length > 0 || answer.clarification)
      ? answer
      : undefined;
  const text = usable?.answer || content;
  if (!text && !usable) return null;
  return { id, at, msg: { id, role: "assistant", text, answer: usable } };
}

export async function fetchHistory(): Promise<Conversation[]> {
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return [];

  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, role, content, structured:structured_data, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error("History unavailable");

  const rows = (data ?? [])
    .map((r) => toRow(r))
    .filter((r): r is Row => r !== null)
    .reverse();

  const convs: Conversation[] = [];
  let cur: Conversation | null = null;
  let lastTime = 0;
  for (const r of rows) {
    const t = new Date(r.at).getTime();
    if (!cur || t - lastTime > GAP_MS) {
      cur = { id: r.id, title: "", at: r.at, messages: [] };
      convs.push(cur);
    }
    cur.messages.push(r.msg);
    lastTime = t;
  }
  for (const c of convs) {
    const first = c.messages.find((m) => m.role === "user");
    const t = (first ? first.text : "").trim();
    c.title = t ? (t.length > 52 ? `${t.slice(0, 50)}…` : t) : "Conversation";
  }
  return convs.reverse();
}
