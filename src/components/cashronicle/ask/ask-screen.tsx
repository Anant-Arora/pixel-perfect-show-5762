import { demoMode } from "@/lib/supabase";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUp,
  Eye,
  History,
  PieChart,
  Plus,
  Repeat,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import "./ask.css";
import { askQuestion } from "@/lib/api";
import { fetchTransactions, type Txn } from "@/components/cashronicle/transactions/tx-data";
import { computeStats } from "@/components/cashronicle/insights/in-data";
import {
  buildSuggestions,
  demoAnswer,
  fetchHistory,
  followUps,
  loadFeedback,
  normalizeAnswer,
  saveFeedback,
  type ChatMsg,
  type Conversation,
  type Fb,
} from "./ak-data";
import { AnswerBody, HistoryPanel, Orb, Tools, Typing } from "./ak-parts";
import { whenLabel } from "./labels";

const MAX = 600;
const STATUS = ["Reading your summary", "Thinking it through", "Writing your answer"];
const SUG_ICONS = [PieChart, Repeat, Eye, TrendingUp];
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Composer(props: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  busy: boolean;
}) {
  const { value, onChange, onSend, busy } = props;
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches) ref.current?.focus();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(160, el.scrollHeight)}px`;
  }, [value]);

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSend();
    }
  }

  const left = MAX - value.length;
  return (
    <div className="ak-dock">
      <form
        className="ak-composer"
        onSubmit={(event) => {
          event.preventDefault();
          onSend();
        }}
      >
        <textarea
          ref={ref}
          className="ak-input"
          rows={1}
          maxLength={MAX}
          value={value}
          placeholder="Ask about your spending…"
          aria-label="Your question"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKey}
        />
        <button
          type="submit"
          className="ak-send"
          disabled={busy || !value.trim()}
          aria-label="Send question"
        >
          <ArrowUp size={18} />
        </button>
      </form>
      <p className="ak-hint">
        Enter to send · Shift+Enter for a new line{left <= 100 ? ` · ${left} left` : ""}
      </p>
      <p className="ak-hint">
        Answers use your saved summary and are cautious and educational, not personal advice. Recent
        questions may be used as context.
      </p>
    </div>
  );
}

export function AskScreen({ name }: { name: string }) {
  const [items, setItems] = useState<Txn[]>([]);
  const [demo, setDemo] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready">("loading");
  const [live, setLive] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [step, setStep] = useState(0);
  const [fbMap, setFbMap] = useState<Record<string, Fb>>(() => loadFeedback());
  const [copied, setCopied] = useState<string | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [hStatus, setHStatus] = useState<"loading" | "ready" | "error">("loading");
  const [viewing, setViewing] = useState<Conversation | null>(null);
  const [drawer, setDrawer] = useState(false);

  const sendingRef = useRef(false);
  const pendingRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const stats = useMemo(() => computeStats(items), [items]);
  const hasData = items.length > 0 && stats.spent > 0;
  const suggestions = useMemo(() => buildSuggestions(stats, hasData), [stats, hasData]);
  const feed = viewing ? viewing.messages : live;
  const chatting = feed.length > 0;

  // Load context (transactions) once. Demo users get sample data.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        if (!demoMode) {
          setStatus("ready");
          return;
        }
        const result = await fetchTransactions();
        if (!alive) return;
        setItems(result.items);
        setDemo(result.demo);
      } catch {
        /* the backend has its own context; suggestions simply fall back to generic ones */
      }
      if (alive) setStatus("ready");
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await fetchHistory());
      setHStatus("ready");
    } catch {
      setHStatus("error");
    }
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    if (demo) setHStatus("ready");
    else void loadHistory();
  }, [status, demo, loadHistory]);

  useEffect(() => {
    if (!sending) {
      setStep(0);
      return;
    }
    const id = window.setInterval(() => setStep((s) => (s + 1) % STATUS.length), 1600);
    return () => window.clearInterval(id);
  }, [sending]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const behavior = reduce ? "auto" : "smooth";
    if (viewing) topRef.current?.scrollIntoView({ behavior, block: "start" });
    else if (live.length > 0) endRef.current?.scrollIntoView({ behavior, block: "end" });
  }, [live.length, sending, viewing]);

  const send = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (!q || sendingRef.current) return;
      sendingRef.current = true;
      setViewing(null);
      setDrawer(false);
      setSending(true);
      setInput("");
      setLive((list) => [...list, { id: `u-${Date.now()}`, role: "user", text: q }]);
      try {
        let answer;
        if (demo) {
          await wait(900);
          answer = demoAnswer(q, stats);
        } else {
          answer = normalizeAnswer(await askQuestion(q));
        }
        if (!answer.answer && !answer.clarification) throw new Error("empty answer");
        setLive((list) => [
          ...list,
          { id: `a-${Date.now()}`, role: "assistant", text: answer.answer, answer, animate: true },
        ]);
        if (!demo) void loadHistory();
      } catch {
        setLive((list) => [
          ...list,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text: "I couldn't get an answer just now. Your question wasn't lost. Please try again in a moment.",
            error: true,
            retryOf: q,
          },
        ]);
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [demo, stats, loadHistory],
  );

  // A question handed over from Home, Transactions or Insights ("Ask about this")
  useEffect(() => {
    if (status !== "ready" || pendingRef.current) return;
    pendingRef.current = true;
    let q = "";
    try {
      q = sessionStorage.getItem("cr-pending-question") ?? "";
      sessionStorage.removeItem("cr-pending-question");
    } catch {
      /* storage can be unavailable */
    }
    if (q.trim()) void send(q);
  }, [status, send]);

  function newChat() {
    setLive([]);
    setViewing(null);
    setInput("");
    setDrawer(false);
  }

  function retry(m: ChatMsg) {
    const q = m.retryOf;
    if (!q) return;
    setLive((list) => {
      const i = list.findIndex((x) => x.id === m.id);
      if (i < 0) return list;
      const prev = list[i - 1];
      const cut = prev && prev.role === "user" && prev.text === q ? i - 1 : i;
      return [...list.slice(0, cut), ...list.slice(i + 1)];
    });
    void send(q);
  }

  function giveFeedback(id: string, value: Fb) {
    setFbMap((prev) => {
      const next = { ...prev };
      if (next[id] === value) delete next[id];
      else next[id] = value;
      saveFeedback(next);
      return next;
    });
  }

  async function copy(m: ChatMsg) {
    const a = m.answer;
    if (!a) return;
    const text = [
      a.answer,
      a.facts.length ? `From your data:\n${a.facts.map((f) => `- ${f}`).join("\n")}` : "",
      a.reading ? `Our reading: ${a.reading}` : "",
      a.perspective ? `General perspective: ${a.perspective}` : "",
      a.safety ? `Note: ${a.safety}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(m.id);
      window.setTimeout(() => setCopied((c) => (c === m.id ? null : c)), 1600);
    } catch {
      /* clipboard can be blocked by the browser */
    }
  }

  const asked = live.filter((m) => m.role === "user").map((m) => m.text);
  const dates = items.map((t) => t.date).sort();
  const range = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : "";

  const composer = (
    <Composer value={input} onChange={setInput} onSend={() => void send(input)} busy={sending} />
  );

  return (
    <div className="ak-root">
      <div className="ak-glow" aria-hidden data-busy={sending} />
      <div className="ak-layout">
        <HistoryPanel
          open={drawer}
          demo={demo}
          status={hStatus}
          items={history}
          activeId={viewing ? viewing.id : null}
          onPick={(c) => {
            setViewing(c);
            setDrawer(false);
          }}
          onClose={() => setDrawer(false)}
          onNew={newChat}
        />

        <section className="ak-chat" aria-label="Ask Cashronicle">
          <div ref={topRef} />
          <div className="ak-bar">
            <button
              type="button"
              className="ak-bar-btn ak-hist-btn"
              onClick={() => setDrawer(true)}
            >
              <History size={16} aria-hidden /> History
            </button>
            <span />
            {chatting ? (
              <button type="button" className="ak-bar-btn" onClick={newChat}>
                <Plus size={16} aria-hidden /> New chat
              </button>
            ) : null}
          </div>

          {viewing ? (
            <div className="ak-banner">
              <span>Viewing a past conversation · {whenLabel(viewing.at)}</span>
              <button type="button" className="ak-tool" onClick={() => setViewing(null)}>
                Back to current chat
              </button>
            </div>
          ) : null}

          {!chatting && !sending ? (
            <div className="ak-hero">
              <Orb />
              <h2 className="ak-greet">
                {greeting()}
                {name ? `, ${name}` : ""}
              </h2>
              <p className="ak-sub">What would you like to know about your spending?</p>
              <div className="ak-chips">
                {status === "ready" && demo ? (
                  <span className="ak-chip">Demo answers from sample data</span>
                ) : null}
                {status === "ready" && !demo && hasData ? (
                  <span className="ak-chip">Answering from your statement · {range}</span>
                ) : null}
                {status === "ready" && !demo && !hasData ? (
                  <Link to="/upload" className="ak-chip">
                    Manage statement context
                  </Link>
                ) : null}
                <span className="ak-chip">
                  <ShieldCheck size={13} aria-hidden /> Your question and filtered summary may be
                  shared
                </span>
              </div>
              {composer}
              <div className="ak-cards">
                {suggestions.map((s, i) => {
                  const Icon = SUG_ICONS[i % SUG_ICONS.length] ?? Sparkles;
                  return (
                    <button
                      key={s.question}
                      type="button"
                      className="ak-sug"
                      style={{ "--i": i } as CSSProperties}
                      disabled={sending}
                      onClick={() => void send(s.question)}
                    >
                      <span className="ak-sug-ico">
                        <Icon size={18} aria-hidden />
                      </span>
                      <b>{s.title}</b>
                      <span>{s.question}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="ak-feed" role="log" aria-live="polite" aria-label="Conversation">
                {feed.map((m, idx) =>
                  m.role === "user" ? (
                    <div key={m.id} className="ak-msg ak-msg-user">
                      <div className="ak-bubble ak-bubble-user">{m.text}</div>
                    </div>
                  ) : (
                    <div key={m.id} className="ak-msg ak-msg-ai">
                      <Orb small />
                      <div className="ak-col">
                        {m.error ? (
                          <div className="ak-bubble ak-err" role="alert">
                            <p>{m.text}</p>
                            <button
                              type="button"
                              className="ak-btn"
                              onClick={() => retry(m)}
                              disabled={sending}
                            >
                              <RotateCcw size={14} aria-hidden /> Try again
                            </button>
                          </div>
                        ) : m.answer ? (
                          <div className="ak-bubble">
                            <AnswerBody answer={m.answer} animate={m.animate === true} />
                            <Tools
                              copied={copied === m.id}
                              fb={fbMap[m.id]}
                              onCopy={() => void copy(m)}
                              onFb={(value) => giveFeedback(m.id, value)}
                            />
                          </div>
                        ) : (
                          <div className="ak-bubble">
                            <p className="ak-body">{m.text}</p>
                          </div>
                        )}
                        {!viewing && !sending && !m.error && m.answer && idx === feed.length - 1 ? (
                          <div className="ak-follow">
                            {followUps(asked).map((f) => (
                              <button
                                key={f}
                                type="button"
                                className="ak-chip"
                                onClick={() => void send(f)}
                              >
                                {f}
                              </button>
                            ))}
                            <Link to="/nudge" className="ak-chip">
                              <ShoppingBag size={14} aria-hidden /> Check a purchase
                            </Link>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ),
                )}
                {sending ? <Typing text={STATUS[step] ?? "Thinking it through"} /> : null}
                <div ref={endRef} />
              </div>
              {composer}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
