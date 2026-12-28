import { Planner } from "../planning/view";
import { ForecastPanel } from "../forecast/view";
import { useAction } from "./use-action";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Wallet, Landmark, ChevronRight } from "lucide-react";
import {
  base,
  day,
  days,
  field,
  list,
  minor,
  sorted,
  type Scope,
  type Prefs,
  type Group,
} from "./model";
import { Card, More, Retry } from "./parts";
import { Distribution, Trends, Heatmap } from "./charts";
import { Explorer } from "./explorer";

function Metrics({ s }: { s: Scope }) {
  const { r, fmt, drill } = s,
    t = r.totals;
  const items = [
    { name: "Net cash flow", n: t.net, icon: Wallet, note: "All account movements", filter: {} },
    {
      name: "Income",
      n: t.income,
      icon: ArrowDownLeft,
      note: "Excludes transfers",
      filter: { kind: "income" },
    },
    {
      name: "Expenditure",
      n: t.expenditure,
      icon: ArrowUpRight,
      note: fmt(t.refunds) + " in net refunds",
      filter: {},
    },
    {
      name: "Savings",
      n: t.savings,
      icon: Landmark,
      note: t.income
        ? ((100 * t.savings) / t.income).toFixed(1) + "% of income"
        : "Rate unavailable",
      filter: {},
    },
  ];
  return (
    <div className="metrics">
      {items.map(({ name, n, icon: Icon, note, filter }) => (
        <button key={name} onClick={() => drill(filter)}>
          <span>
            <i>
              <Icon />
            </i>
            {name}
          </span>
          <strong>{fmt(n)}</strong>
          <small>{note}</small>
        </button>
      ))}
    </div>
  );
}
function Merchants({ s, full = false }: { s: Scope; full?: boolean }) {
  const { r, fmt, drill, a } = s;
  const aliases = useQuery({
    queryKey: [...s.key, "aliases"],
    enabled: full,
    queryFn: ({ signal }) =>
      list<{
        custom: { merchant: string; category: string }[];
        catalogue: Record<string, [string, string]>;
      }>(base(a) + "/merchants?limit=200", signal),
  });
  return (
    <Card
      title="Top merchants"
      wide={full}
      action={!full && <More onClick={() => s.open("Merchants")} />}
    >
      {!Object.keys(r.merchants).length && <p>No purchases found.</p>}
      {sorted(r.merchants)
        .slice(0, full ? undefined : 5)
        .map(([name, n], i) => {
          const info = r.merchant_details[name];
          return (
            <div key={name}>
              <button className="row" onClick={() => drill({ merchant: name, kind: "expense" })}>
                <i>{name.slice(0, 1)}</i>
                <span className="grow">
                  {name}
                  {r.candidates.some((c) => c.merchant === name) ? " · recurring candidate" : ""}
                  <span className="track">
                    <span style={{ width: (100 * n) / r.totals.gross + "%" }} />
                  </span>
                </span>
                <b>{fmt(n)}</b>
                <ChevronRight />
              </button>
              {full && info && (
                <p>
                  {info.count} purchases · Average {fmt(Math.round(n / info.count))} ·{" "}
                  {Object.keys(info.categories).join(", ")} ·{" "}
                  {Object.entries(info.monthly)
                    .sort()
                    .map(([m, v]) => m + " " + fmt(v))
                    .join(" / ")}{" "}
                  {aliases.data?.catalogue[name]?.[1] &&
                    " · Matches " + aliases.data.catalogue[name]![1]}
                </p>
              )}
            </div>
          );
        })}
      {full && aliases.isError && <Retry error={aliases.error} retry={aliases.refetch} />}
      {full &&
        aliases.data?.custom.map((c, i) => (
          <p key={i}>
            Saved alias → {c.merchant} · {c.category}
          </p>
        ))}
    </Card>
  );
}
function Schedule({ s }: { s: Scope }) {
  const dates = s.r.candidates.map((c) => c.next_expected).sort();
  const [month, set] = useState(dates[0]!.slice(0, 7));
  const first = month + "-01";
  return (
    <section className="inset">
      <div className="line">
        <h3>Estimated payment calendar</h3>
        <select aria-label="Expected month" value={month} onChange={(e) => set(e.target.value)}>
          {[...new Set(dates.map((d) => d.slice(0, 7)))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="calendar">
        {Array.from("MTWTFSS", (d, i) => (
          <small key={i}>{d}</small>
        ))}
        {Array.from({ length: 31 }, (_, i) => day(first, i))
          .filter((d) => d.startsWith(month))
          .map((d, i) => {
            const events = s.r.candidates.filter((c) => c.next_expected === d);
            return (
              <button
                key={d}
                disabled={!events.length}
                className={events.length ? "has-event" : ""}
                style={{
                  gridColumnStart: i ? undefined : ((new Date(first).getUTCDay() + 6) % 7) + 1,
                }}
                aria-label={
                  "Estimated schedule " + d + " " + events.map((c) => c.merchant).join(", ")
                }
                onClick={() => document.getElementById("due-" + d)?.focus()}
              >
                {i + 1}
                {events.length ? " •" : ""}
              </button>
            );
          })}
      </div>
      <p>
        Dates inferred from posting intervals. Select a marked date to review the evidence below.
      </p>
    </section>
  );
}
function Recurring({ s, full = false }: { s: Scope; full?: boolean }) {
  const { r, fmt, drill } = s;
  const cs = [...r.candidates].sort((a, b) => a.next_expected.localeCompare(b.next_expected));
  return (
    <Card
      title="Recurring candidates"
      wide={full}
      action={!full && <More onClick={() => s.open("Recurring")} />}
    >
      {!cs.length ? (
        <p>
          No pattern found. At least three qualifying purchases at a known merchant are required.
        </p>
      ) : (
        <p>
          Gross purchases at candidate merchants ·{" "}
          {fmt(cs.reduce((sum, c) => sum + (r.merchants[c.merchant] ?? 0), 0))}. Timing evidence
          only. No subscription is confirmed.
        </p>
      )}
      {full && cs.length > 0 && <Schedule s={s} />}
      {cs.map((c, i) => (
        <div
          key={c.merchant}
          tabIndex={-1}
          id={cs[i - 1]?.next_expected === c.next_expected ? undefined : "due-" + c.next_expected}
        >
          <button className="row" onClick={() => drill({ merchant: c.merchant, kind: "expense" })}>
            <span className="grow">
              {c.merchant}
              <small>
                {c.cadence} · Expected {c.next_expected}
                {c.possible_missed ? " · Possibly missed" : ""}
              </small>
            </span>
            {fmt(c.typical_minor)}
          </button>
          {full && (
            <>
              <p>
                Last change {fmt(c.price_change_minor)} ·{" "}
                {c.variable ? "Variable price" : "Within price tolerance"} · {c.limitation}
              </p>
              <div className="line">
                {c.evidence.map((d, i) => (
                  <button
                    key={i}
                    onClick={() => drill({ merchant: c.merchant, starts: d, ends: d })}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </Card>
  );
}
function Budget({
  s,
  p,
  update,
  busy,
  edit,
}: {
  s: Scope;
  p: Prefs;
  update: (p: Prefs) => Promise<void>;
  busy: boolean;
  edit: boolean;
}) {
  const { r, a, fmt } = s;
  const act = useAction();
  return (
    <Card
      title="Monthly budget"
      action={!edit && <More label="Manage" onClick={() => s.open("Budgets")} />}
    >
      {edit && (
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            const amount = field(new FormData(e.currentTarget), "amount");
            void act.run(async () => {
              const budgets = { ...p.budgets };
              if (amount) budgets[a.id] = minor(amount, a.scale);
              else delete budgets[a.id];
              await update({ ...p, budgets });
            });
          }}
        >
          <label>
            Monthly limit · {a.currency}
            <input name="amount" inputMode="decimal" placeholder="Blank removes limit" />
          </label>
          <button disabled={busy}>Save limit</button>
          {act.status}
        </form>
      )}
      {!p.budgets[a.id] ? (
        <p>Set an account limit to compare monthly spending with your budget.</p>
      ) : (
        Object.entries(r.budgets).map(([m, b]) => {
          const pct = b.budget ? (100 * b.spent) / b.budget : 0;
          const length = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
          return (
            <div key={m}>
              <div className="line">
                {m} · {fmt(b.spent)} of {fmt(b.budget)}
              </div>
              <span className="track">
                <span style={{ width: Math.min(100, Math.max(0, pct)) + "%" }} />
              </span>
              <p>
                {pct.toFixed(1)}% recorded ·{" "}
                {b.remaining == null
                  ? "Full month needed for remaining budget"
                  : fmt(b.remaining) + " remaining"}
                {b.budget && b.complete
                  ? " · Daily " +
                    fmt(Math.round(b.spent / length)) +
                    " vs target " +
                    fmt(Math.round(b.budget / length))
                  : ""}
              </p>
            </div>
          );
        })
      )}
    </Card>
  );
}
function Patterns({ s }: { s: Scope }) {
  const { r, fmt, drill } = s;
  const [cat, set] = useState("");
  const months = cat
    ? (r.category_months[cat] ?? {})
    : Object.fromEntries(
        Object.entries(r.budgets)
          .filter(([m]) => r.aggregates[m])
          .map(([m, b]) => [m, b.spent]),
      );
  const changes = (g: Group) =>
    Object.entries(g)
      .sort()
      .map(([m, n], i, arr) => {
        const prev = arr[i - 1];
        return (
          <div className="row" key={m}>
            {m}
            <span>
              {fmt(n)}
              {prev ? " · Δ " + fmt(n - prev[1]) : ""}
            </span>
          </div>
        );
      });
  const daily = Object.entries(r.aggregates)
    .filter(([k]) => k.length === 10)
    .map(([d, t]) => [d, t.gross] as const)
    .sort((a, b) => a[1] - b[1]);
  const median = daily[Math.floor(daily.length / 2)]?.[1] ?? 0;
  const outliers = median && daily.length >= 8 ? daily.filter(([, n]) => n > 2 * median) : [];
  return (
    <>
      <Card
        title="Monthly progression"
        action={
          <select aria-label="Category trend" onChange={(e) => set(e.target.value)}>
            <option value="">Adjusted spend</option>
            {Object.keys(r.categories).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        }
      >
        <p>
          {cat ? "Gross purchases" : "Refund-adjusted"} · Change from previous recorded month.
          Partial periods may differ.
        </p>
        {changes(months)}
      </Card>
      <Card title="Weekly spending">
        <p>ISO week · Change from previous recorded week</p>
        {changes(
          Object.fromEntries(
            Object.entries(r.aggregates)
              .filter(([k]) => k.includes("-W"))
              .map(([m, t]) => [m, t.expenditure]),
          ),
        )}
      </Card>
      <Card title="Unusual days">
        <p>
          Gross spend above twice the middle recorded daily value. Requires eight active days and a
          positive baseline. This is a review rule.
        </p>
        {!outliers.length
          ? "No qualifying days"
          : outliers.map(([d, n]) => (
              <button className="row" key={d} onClick={() => drill({ starts: d, ends: d })}>
                {d} · {fmt(n)}
              </button>
            ))}
      </Card>
      <Heatmap s={s} />
    </>
  );
}
export function Dashboard({
  s,
  view,
  p,
  update,
  busy,
}: {
  s: Scope;
  view: string;
  p: Prefs;
  update: (p: Prefs) => Promise<void>;
  busy: boolean;
}) {
  const { r, fmt } = s;
  const home = view === "Overview";
  const tally = (
    <Card title="Reconciliation">
      <p>
        {r.starts} — {r.ends} · {r.covered_days} of {days(r)} days covered by declared statements.
      </p>
      {Object.entries({
        "Opening balance": r.opening,
        "Gross purchases": r.totals.gross,
        "Net refunds": r.totals.refunds,
        "Internal movements": r.totals.internal,
        "Unresolved transfers": r.totals.unresolved_transfers,
        "Daily spending pace": r.velocity_ratio
          ? Math.round(r.velocity_ratio[0] / r.velocity_ratio[1])
          : null,
        [r.balance_coverage ? "Closing balance" : "Provisional closing balance"]: r.closing,
      }).map(([n, v]) => (
        <div key={n} className="row">
          {n}
          <b>{fmt(v)}</b>
        </div>
      ))}
    </Card>
  );
  const budget = <Budget {...{ s, p, update, busy }} edit={!home} />;
  const cards = {
    "Cash flow": <Trends s={s} />,
    Categories: <Distribution s={s} />,
    Activity: <Explorer s={s} recent />,
    Merchants: <Merchants s={s} />,
    Budget: budget,
    Recurring: <Recurring s={s} />,
    Reconciliation: tally,
  };
  if (view === "Budgets") return budget;
  if (!r.totals.count)
    return (
      <Card title="No activity in this period">
        <p>
          Try another date range, add a transaction or import a CSV. Missing history cannot
          establish a zero balance.
        </p>
        <div className="line">
          <button className="accent" onClick={() => s.open("Import")}>
            Import CSV
          </button>
          <button onClick={() => s.drill({})}>Add transaction</button>
        </div>
      </Card>
    );
  if (view === "Insights")
    return (
      <div className="tiles">
        {tally}
        <Patterns s={s} />
        {cards.Recurring}
        {cards.Merchants}
      </div>
    );
  if (view === "Recurring") return <Recurring s={s} full />;
  if (view === "Merchants") return <Merchants s={s} full />;
  return (
    <>
      {view === "Annual recap" && (
        <p>
          {r.starts.slice(0, 4)} ·{" "}
          {r.coverage === "complete"
            ? "Full coverage"
            : "Incomplete year. Only recorded amounts are shown."}
        </p>
      )}
      <Metrics s={s} />
      {home && !p.hidden && (
        <Planner owner={s.key[1]!} account={s.a.id} revision={s.a.revision} fmt={fmt} />
      )}
      {home && (
        <ForecastPanel
          owner={s.key[1]!}
          account={s.a.id}
          currency={s.a.currency}
          revision={s.a.revision}
          end={
            [
              r.ends,
              day(new Intl.DateTimeFormat("sv-SE", { timeZone: s.a.zone }).format(new Date()), -1),
            ].sort()[0]!
          }
          budget={p.budgets[s.a.id]}
          fmt={fmt}
          hidden={p.hidden}
        />
      )}
      <div className="tiles">
        {home ? (
          p.order
            .filter((n) => !p.off.includes(n))
            .map((n) => (
              <div key={n} className="slot">
                {cards[n]}
              </div>
            ))
        ) : (
          <>
            <Trends s={s} wide />
            {cards.Categories}
            {tally}
            <Patterns s={s} />
            {cards.Merchants}
            {cards.Recurring}
          </>
        )}
      </div>
    </>
  );
}
