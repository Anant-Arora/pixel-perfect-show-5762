import { useEffect, useRef, useState } from "react";
import { ArrowUp, Fingerprint, MessageCirclePlus, Square, Trash2 } from "lucide-react";
import { z } from "zod";
import { apiRequest } from "@/lib/api";
import { accounts, type Account, type Prefs } from "../ledger/model";
import "./assistant.css";

const envelope = z.object({
  answer: z.string(),
  status: z.enum(["ok", "incomplete", "clarify", "unsupported", "unavailable"]),
  plan: z
    .object({
      account_id: z.string(),
      starts: z.string(),
      ends: z.string(),
      revision: z.number().int(),
      intent: z.string(),
      offset: z.number().int(),
    })
    .passthrough(),
  currency: z.string(),
  scale: z.number().int().min(0).max(3),
  coverage: z.string(),
  method: z.string(),
  source: z.string(),
  thread: z.string().nullable(),
  evidence: z.array(z.string()),
  more: z.boolean(),
  facts: z.array(
    z.object({
      value: z.number().int().safe(),
      unit: z.enum(["money", "count", "bps", "days"]),
      label: z.string(),
      detail: z.string(),
      source: z.string(),
    }),
  ),
});
type Reply = z.infer<typeof envelope>;
type Turn = { question: string; reply: Reply };
type Topic = { thread_id: string; created_at: string; content: string };
const historyPath = "/v1/assistant/history";
const starters = [
  "Where did I spend the most last month?",
  "Iss hafte food pe kitna kharch hua?",
  "मेरी बचत कितनी है?",
  "Show recurring payments",
  "Forecast spending next month",
];
function validateReply(raw: unknown, a: Account) {
  const r = envelope.parse(raw);
  if (
    r.plan.account_id !== a.id ||
    r.scale !== a.scale ||
    r.currency !== a.currency ||
    r.plan.starts > r.plan.ends ||
    r.plan.revision < a.revision ||
    (r.status === "ok" ? !r.evidence.length : r.facts.length > 0)
  )
    throw Error("Refresh account");
  return r;
}

function Card({
  turn,
  send,
  busy,
}: {
  turn: Turn;
  send: (text: string, offset?: number, reference?: string, scope?: Reply["plan"]) => void;
  busy: boolean;
}) {
  const { reply: r, question } = turn;
  const [article, read] = useState("");
  async function glossary(ref: string) {
    const slug = ref.split("/").at(-1);
    if (!slug || !/^[a-z]+$/.test(slug)) return;
    try {
      const data = await apiRequest<{ translations: string[] }>("/v1/assistant/glossary/" + slug);
      read(data.translations.join(" · "));
    } catch {
      read("Glossary unavailable.");
    }
  }
  const peak = Math.max(
    1,
    ...r.facts.filter((f) => f.unit === "money").map((f) => Math.abs(f.value)),
  );
  return (
    <article>
      <p className="ask-q">{question}</p>
      <div className="ask-result">
        <small>
          {r.source} · {r.coverage} · {r.currency} · {r.plan.starts} – {r.plan.ends}
        </small>
        <h3>{r.answer}</h3>
        {r.facts.map((f, i) => (
          <div key={i} className="ask-line">
            <span>
              {f.detail} {f.label.replaceAll("_", " ")}
            </span>
            <strong>
              {f.unit === "money"
                ? r.currency +
                  " " +
                  (f.value < 0 ? "−" : "") +
                  Math.trunc(Math.abs(f.value) / 10 ** r.scale).toLocaleString("en-IN") +
                  (r.scale
                    ? "." + String(Math.abs(f.value) % 10 ** r.scale).padStart(r.scale, "0")
                    : "")
                : f.unit === "bps"
                  ? f.value / 100 + "%"
                  : f.value}
            </strong>
            {f.unit === "money" && (
              <meter aria-label={f.label} value={Math.abs(f.value)} min={0} max={peak} />
            )}
          </div>
        ))}
        {r.method && (
          <details>
            <summary>How calculated · revision {r.plan.revision}</summary>
            <p>{r.method}</p>
            {article && <p>{article}</p>}
            {r.evidence.map((ref, i) =>
              ref.startsWith("transaction/") ? (
                <button
                  key={i}
                  disabled={busy}
                  onClick={() => send("Show transaction", 0, ref.slice(12), r.plan)}
                >
                  View entry {ref.slice(12, 20)}
                </button>
              ) : ref.startsWith("glossary/") ? (
                <button key={i} onClick={() => glossary(ref)}>
                  Open source · {ref}
                </button>
              ) : (
                <div key={i}>{ref}</div>
              ),
            )}
          </details>
        )}
        {r.more && (
          <button
            disabled={busy}
            onClick={() => send(question, r.plan.offset + 10, undefined, r.plan)}
          >
            Next entries
          </button>
        )}
      </div>
    </article>
  );
}

export function AskApiPage({ p }: { p: Prefs }) {
  const [list, setList] = useState<Account[]>([]);
  const [selected, select] = useState(p.account);
  const [state, setState] = useState("Loading accounts…");
  const [retry, reload] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    accounts(c.signal)
      .then((items) => {
        if (!c.signal.aborted) {
          setList(items);
          setState(items.length ? "" : "Add an account in Activity to get started.");
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setState("Accounts unavailable. Check financial consent.");
      });
    return () => c.abort();
  }, [retry]);
  const a = list.find((v) => v.id === selected) ?? list[0];
  if (!a)
    return (
      <p role="status">
        {state} <button onClick={() => reload(retry + 1)}>Refresh</button>
      </p>
    );
  return (
    <section className="ask-room">
      <div className="ask-controls">
        <select aria-label="Ledger account" value={a.id} onChange={(e) => select(e.target.value)}>
          {list.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} · {item.currency}
            </option>
          ))}
        </select>
        <small>
          <Fingerprint /> Read-only · Local calculations
        </small>
      </div>
      <Conversation key={a.id} a={a} budget={p.budgets[a.id]} />
    </section>
  );
}

function Conversation({ a, budget }: { a: Account; budget: number | undefined }) {
  const [turns, show] = useState<Turn[]>([]);
  const [text, edit] = useState("");
  const [language, setLanguage] = useState("");
  const [busy, wait] = useState(false);
  const [failure, fail] = useState("");
  const [remember, save] = useState(false);
  const [portfolio, include] = useState(false);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [notice, notify] = useState("");
  const active = useRef<AbortController | null>(null);
  const recent = turns.at(-1)?.reply;
  const thread = useRef<string | null>(null);
  const [starts, from] = useState("");
  const [ends, to] = useState("");
  const [payday, setPayday] = useState("");
  const [delay, setDelay] = useState("");
  const [salary, setSalary] = useState("");
  useEffect(() => () => active.current?.abort(), []);
  function clear() {
    active.current?.abort();
    wait(false);
    show([]);
    fail("");
    edit("");
    thread.current = null;
    setSalary("");
    setDelay("");
    setPayday("");
    from("");
    to("");
  }
  async function memory(action: string, id?: string) {
    try {
      if (action === "withdraw") {
        const consent = await apiRequest<{ policy_version: string }>("/privacy/consent");
        await apiRequest("/privacy/consent", {
          method: "PUT",
          body: JSON.stringify({
            purpose: "memory",
            granted: false,
            policy_version: consent.policy_version,
          }),
        });
        clear();
        save(false);
        setTopics([]);
        notify("Memory disabled and saved history erased.");
        return;
      }
      if (action === "delete") {
        await apiRequest(historyPath + (id ? "?thread=" + id : ""), { method: "DELETE" });
        clear();
      }
      const rows = await apiRequest<Topic[]>(historyPath);
      setTopics(rows);
      notify(rows.length ? "Latest saved topics" : "No saved topics.");
    } catch {
      setTopics([]);
      notify("Review memory consent in Privacy.");
    }
  }
  async function send(question: string, offset = 0, reference?: string, scope?: Reply["plan"]) {
    if (!question.trim() || busy) return;
    const c = new AbortController();
    active.current = c;
    wait(true);
    fail("");
    const timer = setTimeout(() => c.abort(), 18000);
    try {
      const raw = await apiRequest<unknown>("/v1/ask", {
        method: "POST",
        signal: c.signal,
        body: JSON.stringify({
          question,
          account_id: a.id,
          language: language || undefined,
          budget_minor: budget,
          remember,
          portfolio,
          thread: remember ? thread.current : null,
          starts: scope?.starts || starts || undefined,
          ends: scope?.ends || ends || undefined,
          ...(payday && delay && salary && /salary|वेतन|payday/i.test(question)
            ? {
                payday,
                delay_days: Number(delay),
                salary_minor: Number(salary) * 10 ** a.scale,
              }
            : {}),
          reference,
          offset,
          context: scope ?? (recent?.status === "ok" ? recent.plan : undefined),
        }),
      });
      if (c.signal.aborted) return;
      const reply = validateReply(raw, a);
      if (reply.thread) thread.current = reply.thread;
      show((prev) => [
        ...prev.filter((t) => t.reply.plan.revision === reply.plan.revision).slice(-11),
        { reply, question },
      ]);
      edit("");
    } catch {
      if (active.current === c) fail(question);
    } finally {
      clearTimeout(timer);
      if (active.current === c) {
        wait(false);
        active.current = null;
      }
    }
  }
  return (
    <>
      <div className="ask-controls">
        <select
          aria-label="Answer language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          <option value="">Auto language</option>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="hinglish">Hinglish</option>
        </select>
        <button onClick={clear}>
          <MessageCirclePlus /> New chat
        </button>
        <details>
          <summary>Scope &amp; privacy</summary>
          <details>
            <summary>Salary delay assumptions</summary>
            <label>
              Expected payday{" "}
              <input type="date" value={payday} onChange={(e) => setPayday(e.target.value)} />
            </label>
            <label>
              Monthly salary in whole {a.currency}{" "}
              <input
                type="number"
                min="1"
                step="1"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </label>
            <label>
              Days delayed{" "}
              <input
                type="number"
                min="1"
                max="90"
                value={delay}
                onChange={(e) => setDelay(e.target.value)}
              />
            </label>
          </details>
          <label>
            From <input type="date" value={starts} onChange={(e) => from(e.target.value)} />
          </label>
          <label>
            Through <input type="date" value={ends} onChange={(e) => to(e.target.value)} />
          </label>
          <label>
            <input
              type="checkbox"
              checked={portfolio}
              onChange={(e) => {
                clear();
                include(e.target.checked);
              }}
            />{" "}
            Include all {a.currency} accounts for twin questions
          </label>
          <label>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => {
                clear();
                save(e.target.checked);
              }}
            />{" "}
            Save topics only with Privacy consent
          </label>
          <p>Messages stay on this screen. Saved topics exclude prompts and amounts.</p>
          <button onClick={() => memory("read")}>Inspect history</button>
          <button
            onClick={() => {
              if (confirm("Delete all saved chat history?")) void memory("delete");
            }}
          >
            Delete all
          </button>
          <button
            onClick={() => {
              if (confirm("Disable memory and delete saved chats?")) void memory("withdraw");
            }}
          >
            Withdraw memory
          </button>
          <p role="status">{notice}</p>
          {topics.map((t, i) => (
            <div key={i}>
              {t.created_at.slice(0, 10)} · {t.content}{" "}
              <button
                aria-label="Delete conversation"
                onClick={() => memory("delete", t.thread_id)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </details>
      </div>
      {!turns.length && (
        <header>
          <small>ASK CASHRONICLE</small>
          <h2>What would you like to understand?</h2>
          <p>Explore your ledger, check a forecast or try a hypothetical purchase.</p>
        </header>
      )}
      <div aria-live="polite">
        {turns.map((turn, i) => (
          <Card key={i} turn={turn} send={send} busy={busy} />
        ))}
        {busy && <p role="status">Checking statement coverage and calculations…</p>}
        {failure && (
          <p role="alert">
            Unable to verify. Check permissions or start a new chat after ledger changes.{" "}
            <button onClick={() => send(failure)}>Retry</button>
          </p>
        )}
      </div>
      <div className="ask-controls">
        {(recent?.status === "ok"
          ? [
              "Explain that in Hindi",
              ...(recent.plan.intent === "spend"
                ? ["Exclude refunds", "What if I reduced it by 20%?"]
                : []),
              "Show transactions this month",
            ]
          : starters
        ).map((q) => (
          <button key={q} disabled={busy} onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input
          aria-label="Financial question"
          placeholder="Ask about this account…"
          maxLength={500}
          value={text}
          onChange={(e) => edit(e.target.value)}
          disabled={busy}
        />
        {busy ? (
          <button
            type="button"
            onClick={() => {
              active.current?.abort();
              active.current = null;
              wait(false);
            }}
          >
            <Square /> Stop
          </button>
        ) : (
          <button
            disabled={!text.trim() || Boolean(starts) !== Boolean(ends)}
            aria-label="Send question"
          >
            <ArrowUp />
          </button>
        )}
      </form>
    </>
  );
}
