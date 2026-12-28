import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { day, minor } from "../ledger/model";
import { Retry, Wait } from "../ledger/parts";
import type { Format } from "../twin/model";
import {
  controls,
  kinds,
  type Goal,
  type Plan,
  type Event,
  type Workspace,
  type Report,
} from "./model";
import { Results } from "./results";
import "./planning.css";
type Props = { account: string; owner: string; revision: number; fmt: Format };
const blank: Plan = {
  horizon: 30,
  seed: 42,
  samples: 0,
  assumptions: {
    income: 0,
    essential: 0,
    payday: 1,
    reserve: 0,
    surplus: 0,
    budget: 0,
    inflation_bps: 0,
  },
  alternatives: [{ name: "Option A", events: [] }],
};
function Money({
  label,
  scale,
  value,
  set,
}: {
  label: string;
  scale: number;
  value: number;
  set: (x: number) => void;
}) {
  const [text, edit] = useState<string>();
  const display = (value / 10 ** scale).toFixed(scale);
  return (
    <label>
      {label}
      <input
        inputMode="decimal"
        value={text ?? display}
        onFocus={(e) => e.target.select()}
        onBlur={() => edit(undefined)}
        onChange={(e) => {
          const v = e.target.value;
          try {
            const x = /^0*\.?0*$/.test(v) ? 0 : minor(v.replace(/\.$/, ""), scale);
            if (x <= 1e11 && (v.split(".")[1]?.length ?? 0) <= scale) {
              edit(v);
              set(x);
            }
          } catch {
            return;
          }
        }}
      />
    </label>
  );
}
function GoalEditor({
  initial,
  scale,
  save,
  cancel,
}: {
  initial: Goal;
  scale: number;
  save: (g: Goal) => void;
  cancel: () => void;
}) {
  const [g, set] = useState(initial),
    [next, step] = useState(false);
  const fields = next
    ? (["planned", "minimum", "maximum", "protected"] as const)
    : (["target", "funded"] as const);
  return (
    <article>
      <h4>{next ? "2 · Funding rules" : "1 · Goal details"}</h4>
      <div className="decision-fields">
        {!next && (
          <>
            <label>
              Goal name
              <input
                maxLength={60}
                value={g.name}
                onChange={(e) => set({ ...g, name: e.target.value })}
              />
            </label>
            <label>
              Deadline
              <input
                type="date"
                value={g.deadline}
                onChange={(e) => set({ ...g, deadline: e.target.value })}
              />
            </label>
          </>
        )}
        {fields.map((k) => (
          <Money
            key={k}
            label={
              {
                target: "Target",
                funded: "Already earmarked",
                minimum: "Minimum",
                maximum: "Maximum",
                planned: "Planned contribution",
                protected: "Protected liquidity",
              }[k]
            }
            scale={scale}
            value={g[k]}
            set={(v) => set({ ...g, [k]: v })}
          />
        ))}
        {next && (
          <>
            <label>
              Frequency
              <select
                value={g.frequency}
                onChange={(e) => set({ ...g, frequency: e.target.value })}
              >
                <option>monthly</option>
                <option>weekly</option>
              </select>
            </label>
            <label>
              Priority (1 first)
              <input
                type="number"
                min="1"
                max="5"
                value={g.priority}
                onChange={(e) => set({ ...g, priority: +e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <button onClick={cancel}>Cancel</button>
      <button
        disabled={!g.name.trim() || !g.deadline || !g.target || g.funded > g.target}
        onClick={() => step(!next)}
      >
        {next ? "Back" : "Funding rules"}
      </button>
      {next && (
        <button className="primary-plan" onClick={() => save(g)}>
          Save goal
        </button>
      )}
    </article>
  );
}
export function Planner(props: Props) {
  const [open, set] = useState(false);
  return (
    <section className="panel wide decisions">
      <div className="decision-line">
        <h2>Goals & what-if studio</h2>
        <button className="primary-plan" aria-expanded={open} onClick={() => set(!open)}>
          {open ? "Close studio" : "Explore scenarios"}
        </button>
      </div>
      {open && <Studio key={[props.owner, props.account, props.revision].join("/")} {...props} />}
    </section>
  );
}
function Studio({ account, owner, fmt, revision }: Props) {
  const path = "/v1/accounts/" + account + "/planning";
  const key = ["planning", owner, account, revision];
  const client = useQueryClient();
  const q = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiRequest<Workspace>(path, { signal }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [goal, edit] = useState<Goal>(),
    [plan, setPlan] = useState(blank),
    [saved, select] = useState(""),
    [name, title] = useState("My comparison"),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const [ready, commit] = useState<Plan>();
  useEffect(() => {
    const timer = setTimeout(() => commit(plan), 500);
    return () => clearTimeout(timer);
  }, [plan]);
  const w = q.data;
  const stamp = { day: w?.day, revision: w?.revision, twin: w?.twin };
  const r = useQuery({
    queryKey: [...key, stamp, saved, ready],
    enabled: !!w && !q.error && !!ready && plan === ready,
    queryFn: ({ signal }) =>
      saved
        ? apiRequest<Report>(path + "/saved/" + saved, { signal })
        : apiRequest<Report>(path + "/compare", {
            method: "POST",
            body: JSON.stringify({
              ...stamp,
              plan: {
                ...ready,
                assumptions: { ...ready?.assumptions, budget: ready?.assumptions.budget || null },
              },
            }),
            signal,
          }),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (q.error) return <Retry retry={() => void q.refetch()} error={q.error} />;
  if (!w) return <Wait />;
  const first = day(w.day, 1),
    a = plan.assumptions;
  const update = (patch: Partial<Plan>) => {
    select("");
    setPlan({ ...plan, ...patch });
  };
  const branch = (i: number, patch: Partial<Plan["alternatives"][number]>) =>
    update({ alternatives: plan.alternatives.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const change = async (action: string, id: string, patch: object = {}) => {
    lock(true);
    fail("");
    try {
      const data = await apiRequest<Workspace>(path, {
        method: "PUT",
        body: JSON.stringify({ ...stamp, action, id, request: crypto.randomUUID(), ...patch }),
      });
      client.setQueryData(key, data);
      edit(undefined);
      if (action === "delete" && saved === id) select("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  };
  const save = (g: Goal) => void change("goal", g.id, { goal: g });
  const event: Event = {
    kind: "purchase",
    start: first,
    until: null,
    amount: 0,
    repeat: "once",
    delay: 7,
    goal: null,
  };
  return (
    <>
      <p>
        Recorded · {w.day} · {w.zone} · {w.currency} {fmt(w.opening)} · Ledger {w.ledger}{" "}
        <button onClick={() => void q.refetch()}>Refresh</button>
      </p>
      <fieldset disabled={busy}>
        <div className="decision-line">
          <h3>Financial goals</h3>
          <button
            onClick={() =>
              edit({
                id: crypto.randomUUID(),
                name: "",
                target: 0,
                funded: 0,
                planned: 0,
                minimum: 0,
                maximum: 1e11,
                deadline: day(w.day, 365),
                priority: 3,
                frequency: "monthly",
                protected: 0,
                archived: false,
              })
            }
          >
            Add goal
          </button>
        </div>
        <p>
          Earliest contribution {first}. Earmarks stay in this account. Set a monthly funding cap
          below to simulate new contributions.
        </p>
        <div className="decision-grid">
          {w.goals.map((g) => (
            <article key={g.id}>
              <h4>
                {g.name} {g.archived ? "· archived" : ""}
              </h4>
              <progress value={g.funded} max={g.target} />
              {fmt(g.funded)} of {fmt(g.target)} · {fmt(g.target - g.funded)} remaining by{" "}
              {g.deadline}
              <div>
                <button onClick={() => edit(g)}>Edit</button>
                <button onClick={() => save({ ...g, archived: !g.archived })}>
                  {g.archived ? "Restore" : "Archive"}
                </button>
              </div>
            </article>
          ))}
        </div>
        {goal && (
          <GoalEditor
            key={goal.id}
            initial={goal}
            scale={w.scale}
            save={save}
            cancel={() => edit(undefined)}
          />
        )}
        {w.history.length > 0 && (
          <details>
            <summary>Progress history</summary>
            {w.history.map(({ goal: g, day: d }, i) => (
              <p key={i}>
                {d} · {g.name} · {fmt(g.funded)} {g.archived ? "archived" : ""}
              </p>
            ))}
          </details>
        )}
        <h3>Saved comparisons</h3>
        {!w.saved.length && <p>Save a comparison to replay its original snapshot.</p>}
        {w.saved.map((v) => (
          <article key={v.id}>
            {v.name} · {v.known.slice(0, 10)} {v.stale && " · Stale"} ·{" "}
            {v.summary.map(fmt).join(" / ")}
            <div>
              <button onClick={() => select(v.id)}>Replay</button>
              <button
                onClick={() => {
                  title(v.name + " copy");
                  update({
                    ...v.plan,
                    assumptions: { ...v.plan.assumptions, budget: v.plan.assumptions.budget ?? 0 },
                  });
                }}
              >
                Recalculate copy
              </button>
              <button
                onClick={() => {
                  const n = window.prompt("Comparison name", v.name);
                  if (n) void change("rename", v.id, { name: n });
                }}
              >
                Rename
              </button>
              <button
                onClick={() => {
                  if (window.confirm("Delete this saved comparison?")) void change("delete", v.id);
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
        {saved ? (
          <button onClick={() => select("")}>Return to draft</button>
        ) : (
          <>
            <h3>Baseline assumptions</h3>
            <p>
              Enter monthly essentials excluding scheduled charges. Zero budget disables the budget
              test. Amounts in {w.currency}. No interest assumed.
            </p>
            <div className="decision-fields">
              {Object.entries(controls).map(([k, label]) => (
                <Money
                  key={k}
                  label={label}
                  scale={w.scale}
                  value={a[k as keyof typeof controls]}
                  set={(v) => update({ assumptions: { ...a, [k]: v } })}
                />
              ))}
              <label>
                Payday
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={a.payday}
                  onChange={(e) => update({ assumptions: { ...a, payday: +e.target.value } })}
                />
              </label>
              <label>
                Annual inflation (bps)
                <input
                  type="number"
                  min="0"
                  max="5000"
                  value={a.inflation_bps}
                  onChange={(e) =>
                    update({ assumptions: { ...a, inflation_bps: +e.target.value } })
                  }
                />
              </label>
              <label>
                Days
                <input
                  type="number"
                  min="1"
                  max="731"
                  value={plan.horizon}
                  onChange={(e) => update({ horizon: +e.target.value, samples: 0 })}
                />
              </label>
              <label>
                Joint draws
                <select
                  disabled={![7, 30].includes(plan.horizon) || w.currency !== "INR"}
                  value={plan.samples}
                  onChange={(e) => update({ samples: +e.target.value })}
                >
                  <option value="0">Off</option>
                  {[64, 128, 256, 512].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Seed
                <input
                  type="number"
                  min="0"
                  value={plan.seed}
                  onChange={(e) => update({ seed: +e.target.value })}
                />
              </label>
            </div>
            <p>
              Sampling requires P06 evidence in INR over 7 or 30 projected days. Turn draws off for
              deterministic mode.
            </p>
            <h3>What changes?</h3>
            <p>
              Use signed effects through event types. Reductions credit the amount entered. Income
              windows move or remove all baseline receipts. Contributions replace scheduled amounts
              on matching dates.
            </p>
            {plan.alternatives.map((b, i) => (
              <article key={i}>
                <div className="decision-line">
                  <label>
                    Option {i + 1}
                    <input
                      value={b.name}
                      maxLength={60}
                      onChange={(e) => branch(i, { name: e.target.value })}
                    />
                  </label>
                  <button
                    disabled={plan.alternatives.length >= 3}
                    onClick={() =>
                      update({
                        alternatives: [...plan.alternatives, { ...b, name: b.name + " copy" }],
                      })
                    }
                  >
                    Duplicate option
                  </button>
                  {plan.alternatives.length > 1 && (
                    <button
                      onClick={() =>
                        update({ alternatives: plan.alternatives.filter((_, j) => i !== j) })
                      }
                    >
                      Remove option
                    </button>
                  )}
                </div>
                <label>
                  Expense sensitivity · {(b.expense_bps ?? 0) / 100}% of variable spending added or
                  removed
                  <input
                    type="range"
                    min="-10000"
                    max="10000"
                    step="100"
                    value={b.expense_bps ?? 0}
                    onChange={(e) => branch(i, { expense_bps: +e.target.value })}
                  />
                </label>
                {b.events.map((v, j) => {
                  const set = (patch: Partial<Event>) =>
                    branch(i, {
                      events: b.events.map((x, k) => (k === j ? { ...x, ...patch } : x)),
                    });
                  const windowed = v.kind === "delay" || v.kind === "pause";
                  return (
                    <div className="decision-fields" key={j}>
                      <label>
                        Event
                        <select
                          value={v.kind}
                          onChange={(e) =>
                            set({
                              ...event,
                              kind: e.target.value as Event["kind"],
                              start: v.start,
                              repeat: [
                                "subscription",
                                "rent",
                                "raise",
                                "cut",
                                "cancel",
                                "increase",
                                "reduction",
                              ].includes(e.target.value)
                                ? "monthly"
                                : "once",
                            })
                          }
                        >
                          {Object.entries(kinds).map(([k, n]) => (
                            <option key={k} value={k}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Start
                        <input
                          type="date"
                          min={first}
                          value={v.start}
                          onChange={(e) => set({ start: e.target.value })}
                        />
                      </label>
                      {v.kind === "contribution" && (
                        <label>
                          Goal
                          <select
                            value={v.goal ?? ""}
                            onChange={(e) => set({ goal: e.target.value })}
                          >
                            <option value="">Select goal</option>
                            {w.goals
                              .filter((g) => !g.archived)
                              .map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                      {!windowed && (
                        <>
                          <Money
                            label="Event amount"
                            scale={w.scale}
                            value={v.amount}
                            set={(amount) => set({ amount })}
                          />
                          <label>
                            Repeat
                            <select
                              value={v.repeat}
                              onChange={(e) => set({ repeat: e.target.value })}
                            >
                              <option>once</option>
                              <option>weekly</option>
                              <option>monthly</option>
                            </select>
                          </label>
                        </>
                      )}
                      {v.kind === "delay" && (
                        <label>
                          Delay days
                          <input
                            type="number"
                            min="1"
                            value={v.delay}
                            onChange={(e) => set({ delay: +e.target.value })}
                          />
                        </label>
                      )}
                      {(windowed || v.repeat !== "once") && (
                        <label>
                          Through
                          <input
                            type="date"
                            min={v.start}
                            value={v.until ?? ""}
                            onChange={(e) => set({ until: e.target.value || null })}
                          />
                        </label>
                      )}
                      <button
                        onClick={() => branch(i, { events: b.events.filter((_, k) => k !== j) })}
                      >
                        Remove event
                      </button>
                    </div>
                  );
                })}
                <button
                  disabled={b.events.length >= 16}
                  onClick={() => branch(i, { events: [...b.events, event] })}
                >
                  Add event
                </button>
                {[1, 3, 6].map((n) => (
                  <button
                    key={n}
                    disabled={b.events.length >= 16}
                    onClick={() => {
                      const date = new Date(first);
                      const end = new Date(
                        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n + 1, 0),
                      );
                      end.setUTCDate(Math.min(end.getUTCDate(), date.getUTCDate()));
                      const h = Math.round((+end - +date) / 86400000);
                      update({
                        horizon: Math.max(h, plan.horizon),
                        samples: 0,
                        alternatives: plan.alternatives.map((x, k) =>
                          k === i
                            ? {
                                ...x,
                                events: [
                                  ...x.events,
                                  { ...event, kind: "pause", until: day(first, h - 1) },
                                ],
                              }
                            : x,
                        ),
                      });
                    }}
                  >
                    No income · {n} mo
                  </button>
                ))}
              </article>
            ))}
            <div className="decision-line">
              <label>
                Comparison name
                <input maxLength={60} value={name} onChange={(e) => title(e.target.value)} />
              </label>
              <button
                className="primary-plan"
                disabled={!name.trim() || !r.data || !!r.error || ready !== plan}
                onClick={() =>
                  void change("save", crypto.randomUUID(), {
                    name,
                    plan: { ...plan, assumptions: { ...a, budget: a.budget || null } },
                  })
                }
              >
                Save comparison
              </button>
            </div>
          </>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {r.error ? (
        <Retry retry={() => void r.refetch()} error={r.error} />
      ) : ready !== plan || !r.data ? (
        <p role="status">Calculating…</p>
      ) : (
        <Results report={r.data} fmt={fmt} />
      )}
    </>
  );
}
