import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { accounts, minor, day, type Account } from "../ledger/model";
import "./habits.css";

type Group = Record<string, number>;
type Label = {
  intent: string;
  need: string;
  feeling?: string;
  context?: string;
  satisfaction?: number;
  notes?: string;
  again?: boolean;
};
type Row = { id: string; merchant: string; txn_date: string; minor: number; category: string };
type Period = {
  gross: number;
  count: number;
  covered: number;
  average: number | null;
  categories: Group;
  need: Group;
  intent: Group;
  repeated_small: number;
  top_merchant_share: number | null;
  top_category_share: number | null;
  daily_mad: number | null;
  repeats: Group;
  weekend: { per_day: number | null };
  weekday: { per_day: number | null };
  income_day: { per_day: number | null };
  first_half: { per_day: number | null };
  second_half: { per_day: number | null };
  start: string;
  end: string;
};
type Exp = {
  config: { objective: string; state: string; target: number; start: string; end: string };
  stage: string;
  baseline?: number;
  value?: number;
};
type Summary = {
  goals: { id: string; name: string }[];
  current: Period;
  previous: Period;
  comparable: boolean;
  basis: string;
  positive_weeks: number;
  weekly: unknown[];
  funding_weeks: number;
  labels: Record<string, Label>;
  experiments: Record<string, Exp>;
  candidates: Record<string, { suggestion: string; earlier_matching_labels: Group }>;
  recurring_share: number | null;
};
type Prefs = {
  enabled: boolean;
  topics: string[];
  zone: string;
  quiet_start: number;
  quiet_end: number;
  daily: number;
  weekly: number;
  cooldown_hours: number;
  budget: number | null;
  paused_until: string | null;
};
type Decision = {
  id: string;
  action: string;
  at: string;
  explanation: string;
  feedback: string | null;
  suppression: string[];
  verified: boolean;
};
type Result = {
  available: number;
  after: number;
  reserved: number;
  remaining: number | null;
  budget_after: number | null;
  budget_basis: string;
  reserve_gap: number | null;
  obligations: [string, string, number][];
  baseline_band: number[] | null;
  forecast_status: string;
  forecast_reasons: string[];
  warnings: string[];
  note: string;
  scenarios: {
    name: string;
    minimum: number;
    closing: number;
    goals: { name: string; completion: string | null; gap: number }[];
  }[];
};
const tabs = ["Purchase", "Patterns", "Labels", "Journal", "Experiments", "Reminders", "Privacy"];
const topics = [
  "budget",
  "price",
  "recurring",
  "progress",
  "pressure",
  "commitment",
  "change",
  "milestone",
  "goal",
  "reflection",
];
const names: Record<string, string> = {
  behavioural: "Analyse spending and store labels and experiments",
  journal: "Store private journal entries separately",
  recommendations: "Save personalised rules and decision history",
  notifications: "Allow in-app reminders",
  adaptive: "Adaptive learning (inactive)",
  research: "Research participation (inactive here)",
  external_ai: "External AI elsewhere in Cashronicle (never the journal)",
};
type Consent = { permissions: Record<string, boolean>; policy_version: string };
const consentPath = "/privacy/consent?include_adaptive=true";
function saveFile(value: unknown, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function NudgeApiPage() {
  const [list, set] = useState<Account[]>();
  const [id, choose] = useState("");
  const [failure, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    accounts(c.signal)
      .then(set)
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, []);
  const a = list?.find((x) => x.id === id) ?? list?.[0];
  return (
    <section className="habits">
      <header>
        <div>
          <small>REFLECTION</small>
          <h2>Spending & habits</h2>
        </div>
        {a && (
          <label>
            Account
            <select value={a.id} onChange={(e) => choose(e.target.value)}>
              {list?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label} · {x.currency}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {a ? (
        <Workspace key={a.id} a={a} />
      ) : (
        <p role="status">
          {failure
            ? "Review financial permission in Privacy, then reopen Reflection."
            : list
              ? "Add an account to begin."
              : "Loading accounts…"}
        </p>
      )}
    </section>
  );
}
function Workspace({ a }: { a: Account }) {
  const [tab, open] = useState("Purchase");
  const [generation, reset] = useState(0);
  useEffect(() => {
    const clear = () => {
      if (document.hidden) reset((n) => n + 1);
    };
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, []);
  return (
    <>
      <nav aria-label="Financial reflection">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => open(t)}>
            {t}
          </button>
        ))}
      </nav>
      <Panel key={tab + generation} {...{ a, tab, open }} refresh={() => reset((n) => n + 1)} />
    </>
  );
}
function Panel({
  a,
  tab,
  open,
  refresh,
}: {
  a: Account;
  tab: string;
  open: (s: string) => void;
  refresh: () => void;
}) {
  const base = "/v1/accounts/" + a.id + "/behaviour";
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: a.zone }).format(new Date());
  const factor = 10 ** a.scale;
  const fmt = (v?: number | null) =>
    v == null
      ? "Unknown"
      : new Intl.NumberFormat("en", { style: "currency", currency: a.currency }).format(v / factor);
  const pct = (n: number | null) => (n == null ? "Unknown" : (100 * n).toFixed(1) + "%");
  const [card, setCard] = useState<Decision>();
  const [notice, say] = useState("");
  const [busy, lock] = useState(false);
  const [consent, setConsent] = useState<Consent>();
  const [result, show] = useState<Result>();
  const [summary, setSummary] = useState<Summary>();
  const [prefs, setPrefs] = useState<Prefs>();
  const [history, setHistory] = useState<Decision[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [chosen, select] = useState("");
  const [entries, setEntries] = useState<Record<string, Label>>({});
  const [offset, page] = useState(0);
  const journal = tab === "Journal";
  const id = chosen || rows[0]?.id || "";
  const entry = entries[id];
  const resource = journal ? "/journal/" : "/labels/";
  const [limit, threshold] = useState(10 * factor);
  useEffect(() => {
    const c = new AbortController();
    const read = <T,>(path: string) => apiRequest<T>(path, { signal: c.signal });
    async function load() {
      const rights = await read<Consent>(consentPath);
      if (c.signal.aborted) return;
      setConsent(rights);
      if (
        tab === "Purchase" &&
        ["behavioural", "recommendations", "notifications"].every((k) => rights.permissions[k])
      ) {
        const preference = await read<Prefs>(base + "/preferences");
        if (preference.enabled && !c.signal.aborted) {
          const response = await apiRequest<Decision>(base + "/decisions/" + crypto.randomUUID(), {
            method: "POST",
            signal: c.signal,
          });
          if (response.action !== "none" && !c.signal.aborted) setCard(response);
        }
      }
      if (
        tab === "Reminders" &&
        rights.permissions["behavioural"] &&
        rights.permissions["recommendations"]
      ) {
        setPrefs(await read<Prefs>(base + "/preferences"));
        setHistory(await read<Decision[]>(base + "/decisions"));
      }
      if (
        ["Labels", "Patterns", "Experiments"].includes(tab) &&
        rights.permissions["behavioural"]
      ) {
        const data = await read<Summary>(base + "/summary?small=" + limit);
        setSummary(data);
        setEntries(data.labels);
      }
      if (journal && rights.permissions["journal"])
        setEntries(await read<Record<string, Label>>(base + "/journal"));
      if (
        (journal && rights.permissions["journal"]) ||
        (tab === "Labels" && rights.permissions["behavioural"])
      )
        setRows(
          await read<Row[]>(
            base +
              "/purchases?scope=" +
              (journal ? "journal" : "behavioural") +
              "&offset=" +
              offset,
          ),
        );
    }
    void load().catch(() => {
      if (!c.signal.aborted) say("Unable to load. Reopen this tab or check permissions.");
    });
    return () => c.abort();
  }, [base, tab, journal, offset, limit]);
  async function run(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e) {
      show(undefined);
      say(e instanceof Error ? e.message : "Refresh and try again.");
    } finally {
      lock(false);
    }
  }
  const write = <T,>(path: string, method: string, data?: unknown) =>
    apiRequest<T>(base + path, {
      method,
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  const change = (path: string, method: string, data?: unknown) =>
    run(async () => {
      await write(path, method, data);
      refresh();
    });
  const amount = (v: FormData, k: string) => minor(String(v.get(k)), a.scale);
  const label = (v: FormData, k: string) => String(v.get(k) ?? "");
  const needed = journal
    ? ["journal"]
    : tab === "Reminders"
      ? ["behavioural", "recommendations"]
      : ["Patterns", "Experiments", "Labels"].includes(tab)
        ? ["behavioural"]
        : [];
  const missing = needed.filter((k) => !consent?.permissions[k]);
  return (
    <fieldset disabled={busy}>
      <p role="status">{busy ? "Working…" : notice}</p>
      {!consent ? (
        <p>Checking permissions…</p>
      ) : missing.length ? (
        <article>
          <h3>Optional feature</h3>
          <p>Requires {missing.join(" and ")} permission. You can still check a purchase.</p>
          <button onClick={() => open("Privacy")}>Review permissions</button>
        </article>
      ) : (
        <>
          {tab === "Purchase" && (
            <>
              {card && (
                <article role="status">
                  <h3>{card.action}</h3>
                  <p>{card.explanation}</p>
                  <button onClick={() => open("Reminders")}>Why this appeared</button>
                  <button
                    onClick={() => {
                      setCard(undefined);
                      void run(async () => {
                        await write("/decisions/" + card.id + "/feedback", "POST", {
                          event: "dismissed",
                        });
                      });
                    }}
                  >
                    Dismiss
                  </button>
                </article>
              )}
              <form
                onChange={() => show(undefined)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  void run(async () =>
                    show(
                      await write<Result>("/reflection", "POST", {
                        amount: amount(v, "amount"),
                        category: v.get("category"),
                        day: v.get("day"),
                        revision: a.revision,
                        context: v.get("context"),
                        budget: v.get("budget") ? amount(v, "budget") : null,
                      }),
                    ),
                  );
                }}
              >
                <h3>How would this purchase fit?</h3>
                <p>
                  Private calculation · {a.currency} · revision {a.revision}. Nothing is posted to
                  the account.
                </p>
                <div className="hgrid">
                  <label>
                    Purchase amount
                    <input name="amount" required inputMode="decimal" />
                  </label>
                  <label>
                    Category
                    <input name="category" required maxLength={64} />
                  </label>
                  <label>
                    Purchase date
                    <input
                      type="date"
                      name="day"
                      defaultValue={today}
                      min={today}
                      max={day(today, 23)}
                      required
                    />
                  </label>
                  <label>
                    Monthly budget (optional)
                    <input name="budget" inputMode="decimal" />
                  </label>
                </div>
                <label>
                  Context (optional, unsaved)
                  <input name="context" maxLength={160} />
                </label>
                <button>Compare timing</button>
              </form>
              {result && (
                <article aria-live="polite">
                  <h3>Available after earmarks</h3>
                  <h2>
                    {fmt(result.available)} → {fmt(result.after)}
                  </h2>
                  <p>
                    {result.budget_basis} · budget left {fmt(result.remaining)} →{" "}
                    {fmt(result.budget_after)}
                  </p>
                  <p>
                    Reserved {fmt(result.reserved)} · reserve shortfall after purchase{" "}
                    {fmt(result.reserve_gap)}
                  </p>
                  <div className="hgrid">
                    {result.scenarios.map((s) => (
                      <section key={s.name}>
                        <strong>{s.name}</strong>
                        <p>
                          Lowest {fmt(s.minimum)} · close {fmt(s.closing)}
                        </p>
                        {s.goals.map((g, i) => (
                          <p key={i}>
                            {g.name} · {g.completion ?? "No completion in horizon"} · gap{" "}
                            {fmt(g.gap)}
                          </p>
                        ))}
                      </section>
                    ))}
                  </div>
                  <h4>Known obligations</h4>
                  {result.obligations.length
                    ? result.obligations.map(([d, n, v], i) => (
                        <p key={i}>
                          {d} · {n} · {fmt(v)}
                        </p>
                      ))
                    : "None assigned in the projection"}
                  <p>
                    30-day balance range · {result.forecast_status} ·{" "}
                    {result.baseline_band?.map(fmt).join(" – ") ?? "Unavailable"}
                  </p>
                  <p>
                    {result.note} {[...result.warnings, ...result.forecast_reasons].join(" ")}
                  </p>
                </article>
              )}
            </>
          )}
          {tab === "Patterns" && summary && (
            <article>
              <h3>Two 28-day windows</h3>
              <p>{summary.basis}</p>
              {!summary.comparable && (
                <p>Incomplete coverage. Totals describe recorded purchases only.</p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  void run(async () => threshold(amount(v, "small")));
                }}
              >
                <label>
                  Small purchase limit
                  <input name="small" defaultValue={limit / factor} />
                </label>
                <button>Update comparison</button>
              </form>
              <div className="hgrid">
                {[summary.current, summary.previous].map((w) => (
                  <section key={w.start}>
                    <strong>
                      {w.start} – {w.end}
                    </strong>
                    <h2>{fmt(w.gross)}</h2>
                    <p>
                      {w.count} purchases · {w.covered}/28 days covered
                    </p>
                    {Object.entries(w.categories).map(([k, v]) => (
                      <label key={k}>
                        {k} · {fmt(v)}
                        <meter min={0} max={w.gross || 1} value={v} />
                      </label>
                    ))}
                    <p>
                      Average {fmt(w.average)} · daily median absolute deviation {fmt(w.daily_mad)}
                    </p>
                    <p>
                      Largest merchant {pct(w.top_merchant_share)} · largest category{" "}
                      {pct(w.top_category_share)}
                    </p>
                    <p>
                      Daily averages · weekend {fmt(w.weekend.per_day)} · weekday{" "}
                      {fmt(w.weekday.per_day)} · income days {fmt(w.income_day.per_day)}
                    </p>
                    <p>
                      Days 1–15 {fmt(w.first_half.per_day)} · later {fmt(w.second_half.per_day)}
                    </p>
                    <p>Repeated small purchases {fmt(w.repeated_small)}</p>
                    {Object.entries(w.repeats).map(([k, v]) => (
                      <p key={k}>
                        {k} × {v}
                      </p>
                    ))}
                    <h4>Purchase labels</h4>
                    {[w.intent, w.need].map((g, i) => (
                      <p key={i}>
                        {Object.entries(g)
                          .map(([k, v]) => k + " " + fmt(v))
                          .join(" · ")}
                      </p>
                    ))}
                  </section>
                ))}
              </div>
              <p>
                Recurring candidates represent {pct(summary.recurring_share)} of recent spend. Over{" "}
                {summary.weekly.length} covered weeks, {summary.positive_weeks} had positive savings
                and {summary.funding_weeks} had goal funding increases.
              </p>
            </article>
          )}
          {(journal || tab === "Labels") && (
            <article>
              <h3>{journal ? "Private reflection journal" : "Your purchase labels"}</h3>
              <p>
                {journal
                  ? "Kept separate from analytics and external AI."
                  : "Suggestions require at least 10 prior matching labels and 80% agreement. Only you assign intent."}
              </p>
              <button
                disabled={!offset}
                onClick={() => {
                  select("");
                  page(offset - 50);
                }}
              >
                Newer
              </button>{" "}
              <button
                disabled={rows.length < 50}
                onClick={() => {
                  select("");
                  page(offset + 50);
                }}
              >
                Older
              </button>
              {rows.length ? (
                <>
                  <label>
                    Purchase
                    <select value={id} onChange={(e) => select(e.target.value)}>
                      {rows.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.txn_date} · {r.merchant} · {fmt(r.minor)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!journal && (
                    <p>Candidate · {summary?.candidates[id]?.suggestion ?? "No suggestion"}</p>
                  )}
                  <form
                    key={id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = new FormData(e.currentTarget);
                      void change(resource + id, "PUT", {
                        intent: v.get("intent"),
                        need: v.get("need"),
                        ...(journal
                          ? {
                              feeling: v.get("feeling"),
                              context: v.get("context"),
                              notes: v.get("notes"),
                              again: v.get("again") ? v.get("again") === "yes" : null,
                              satisfaction: Number(v.get("satisfaction")) || null,
                            }
                          : {}),
                      });
                    }}
                  >
                    <label>
                      Intent
                      <select name="intent" defaultValue={entry?.intent}>
                        {["unknown", "planned", "unplanned", "recurring"].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Purpose
                      <select name="need" defaultValue={entry?.need}>
                        {["unknown", "essential", "discretionary"].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    {journal && (
                      <>
                        <label>
                          Feeling (optional)
                          <input name="feeling" maxLength={64} defaultValue={entry?.feeling} />
                        </label>
                        <label>
                          Context
                          <input name="context" maxLength={240} defaultValue={entry?.context} />
                        </label>
                        <label>
                          Satisfaction (1–5)
                          <input
                            type="number"
                            min={1}
                            max={5}
                            name="satisfaction"
                            defaultValue={entry?.satisfaction ?? ""}
                          />
                        </label>
                        <label>
                          Would you buy again?
                          <select
                            name="again"
                            defaultValue={entry?.again == null ? "" : entry.again ? "yes" : "no"}
                          >
                            <option value="">Unsure</option>
                            <option>yes</option>
                            <option>no</option>
                          </select>
                        </label>
                        <label>
                          Notes
                          <textarea name="notes" maxLength={2000} defaultValue={entry?.notes} />
                        </label>
                      </>
                    )}
                    <button>Save {journal ? "entry" : "label"}</button>{" "}
                    {entry && (
                      <button type="button" onClick={() => void change(resource + id, "DELETE")}>
                        Delete
                      </button>
                    )}
                  </form>
                </>
              ) : (
                <p>No purchases on this page.</p>
              )}
            </article>
          )}
          {tab === "Experiments" && summary && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  void run(async () => {
                    await write("/experiments/" + crypto.randomUUID(), "PUT", {
                      objective: v.get("objective"),
                      metric: v.get("metric"),
                      target: amount(v, "target"),
                      start: v.get("start"),
                      end: v.get("end"),
                      category: v.get("category"),
                      small: v.get("small") ? amount(v, "small") : 0,
                      goal: v.get("goal") || null,
                    });
                    refresh();
                  });
                }}
              >
                <h3>Try a personal experiment</h3>
                <p>
                  Compare up to 90 days with the preceding period of equal length. A change alone
                  cannot establish cause.
                </p>
                <div className="hgrid">
                  <label>
                    Objective
                    <input name="objective" required maxLength={100} />
                  </label>
                  <label>
                    Measure
                    <select name="metric">
                      {[
                        "gross",
                        "discretionary",
                        "unplanned",
                        "category",
                        "repeated_small",
                        "goal",
                      ].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Start
                    <input type="date" name="start" required defaultValue={today} />
                  </label>
                  <label>
                    End
                    <input type="date" name="end" required defaultValue={day(today, 6)} />
                  </label>
                  <label>
                    Target ({a.currency})<input name="target" inputMode="decimal" required />
                  </label>
                  <label>
                    For category · exact name
                    <input name="category" />
                  </label>
                  <label>
                    For small purchases · maximum
                    <input name="small" />
                  </label>
                  <label>
                    For goal · select goal
                    <select name="goal">
                      <option value="">Choose a goal</option>
                      {summary.goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button>Enrol in experiment</button>
              </form>
              {Object.entries(summary.experiments).map(([k, x]) => (
                <article key={k}>
                  <h3>{x.config.objective}</h3>
                  <p>
                    {x.config.start} – {x.config.end} · {x.stage}
                  </p>
                  <p>
                    Observed {fmt(x.value)} · previous {fmt(x.baseline)} · target{" "}
                    {fmt(x.config.target)}
                  </p>
                  {x.value != null && (
                    <meter
                      aria-label="Amount relative to target"
                      min={0}
                      max={x.config.target || 1}
                      value={Math.max(0, x.value)}
                    />
                  )}
                  {x.stage !== "final" &&
                    x.stage !== "cancelled" &&
                    [x.stage === "paused" ? "active" : "paused", "cancelled"].map((state) => (
                      <button
                        key={state}
                        onClick={() =>
                          void change("/experiments/" + k, "PUT", { ...x.config, state })
                        }
                      >
                        {state === "active" ? "Resume" : state === "paused" ? "Pause" : "Cancel"}
                      </button>
                    ))}
                  <button onClick={() => void change("/experiments/" + k, "DELETE")}>
                    Delete experiment
                  </button>
                </article>
              ))}
            </>
          )}
          {tab === "Reminders" && prefs && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  void run(async () => {
                    await write("/preferences", "PUT", {
                      ...prefs,
                      enabled: v.has("enabled"),
                      topics: v.getAll("topic"),
                      zone: v.get("zone"),
                      daily: Number(v.get("daily")),
                      weekly: Number(v.get("weekly")),
                      quiet_start: Number(v.get("quiet_start")),
                      quiet_end: Number(v.get("quiet_end")),
                      cooldown_hours: Number(v.get("cooldown_hours")),
                      budget: v.get("budget") ? amount(v, "budget") : null,
                    });
                    refresh();
                  });
                }}
              >
                <h3>In-app reminders</h3>
                <p>
                  Evaluated in this workspace only. Turn on notification permission separately.
                  Equal quiet hours disable the quiet window.
                </p>
                <label>
                  <input type="checkbox" name="enabled" defaultChecked={prefs.enabled} /> Enable
                  reminders
                </label>
                <div className="hgrid">
                  <label>
                    Time zone
                    <input name="zone" required defaultValue={prefs.zone} />
                  </label>
                  <label>
                    Monthly budget
                    <input name="budget" defaultValue={prefs.budget ? prefs.budget / factor : ""} />
                  </label>
                  {(["daily", "weekly", "quiet_start", "quiet_end", "cooldown_hours"] as const).map(
                    (k) => (
                      <label key={k}>
                        {k.replaceAll("_", " ")}
                        <input
                          type="number"
                          name={k}
                          defaultValue={prefs[k]}
                          min={k === "cooldown_hours" ? 24 : 0}
                          max={
                            k === "daily"
                              ? 2
                              : k === "weekly"
                                ? 7
                                : k === "cooldown_hours"
                                  ? 672
                                  : 23
                          }
                          required
                        />
                      </label>
                    ),
                  )}
                </div>
                <h4>Topics</h4>
                <div className="hgrid">
                  {topics.map((t) => (
                    <label key={t}>
                      <input
                        type="checkbox"
                        name="topic"
                        value={t}
                        defaultChecked={prefs.topics.includes(t)}
                      />{" "}
                      {t}
                    </label>
                  ))}
                </div>
                <button>Save preferences</button>
              </form>
              <article>
                {prefs.paused_until && <p>Pause ends {prefs.paused_until}</p>}
                <button
                  onClick={() => void change("/preferences", "PUT", { ...prefs, enabled: false })}
                >
                  Disable all reminders
                </button>
                <button
                  onClick={() =>
                    void change("/preferences", "PUT", {
                      ...prefs,
                      paused_until: prefs.paused_until
                        ? null
                        : new Date(Date.now() + 86400000).toISOString(),
                    })
                  }
                >
                  {prefs.paused_until ? "Clear pause" : "Pause for 24 hours"}
                </button>
                <button onClick={() => void change("/decisions/" + crypto.randomUUID(), "POST")}>
                  Check eligibility now
                </button>
                <h3>Decision history · 30 days</h3>
                {history.map((r) => (
                  <section key={r.id}>
                    <strong>
                      {r.action} · {r.at.slice(0, 10)}
                    </strong>
                    <p>
                      {r.explanation} {r.suppression.join(", ")}
                    </p>
                    <details>
                      <summary>
                        Evidence & replay · {r.verified ? "matched" : "check failed"}
                      </summary>
                      <pre>{JSON.stringify(r, null, 2)}</pre>
                    </details>
                    {r.feedback ??
                      (r.action !== "none" &&
                        ["helpful", "irrelevant", "dismissed", "snooze"].map((event) => (
                          <button
                            key={event}
                            onClick={() =>
                              void change("/decisions/" + r.id + "/feedback", "POST", { event })
                            }
                          >
                            {event === "snooze" ? "Snooze 72 hours" : event}
                          </button>
                        )))}
                  </section>
                ))}
              </article>
            </>
          )}
          {tab === "Privacy" && (
            <article>
              <h3>Your permissions</h3>
              <p>
                Permissions apply across your accounts. Withdrawing journal or habit consent deletes
                its data. Withdrawing reminders or recommendations clears their settings and
                history. Essential account tools remain available.
              </p>
              {Object.entries(names).map(([k, n]) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={!!consent.permissions[k]}
                    onChange={() => {
                      if (
                        consent.permissions[k] &&
                        !window.confirm("Withdraw permission and remove associated optional data?")
                      )
                        return;
                      void run(async () => {
                        await apiRequest("/privacy/consent", {
                          method: "PUT",
                          body: JSON.stringify({
                            purpose: k,
                            policy_version: consent.policy_version,
                            granted: !consent.permissions[k],
                          }),
                        });
                        refresh();
                      });
                    }}
                  />{" "}
                  {n}
                </label>
              ))}
              <h4>Private exports · {a.label}</h4>
              {["journal", "behavioural", "recommendations"].map((k) => (
                <button
                  key={k}
                  disabled={!consent.permissions[k]}
                  onClick={() =>
                    void run(async () => saveFile(await apiRequest(base + "/export?scope=" + k), k))
                  }
                >
                  Export {k}
                </button>
              ))}
              <p>
                Deletion removes labels, journal, experiments, preferences and decision history for
                this account.
              </p>
              <button
                onClick={() => {
                  if (window.confirm("Permanently delete optional data for this account?"))
                    void change("", "DELETE");
                }}
              >
                Delete optional account data
              </button>
            </article>
          )}
        </>
      )}
    </fieldset>
  );
}
