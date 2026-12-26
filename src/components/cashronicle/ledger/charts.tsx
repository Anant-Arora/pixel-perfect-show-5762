import { useMemo, useState } from "react";
import { Card, More, Pager } from "./parts";
import { day, days, sorted, type Scope, type Totals } from "./model";
const colors = ["#109884", "#8b82ee", "#f3ab55", "#589fdb", "#e58097", "#8899ac"];
const dot = (i: number) => <i className="dot" style={{ background: colors[i % colors.length] }} />;
const short = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export function Distribution({ s }: { s: Scope }) {
  const { r, fmt, drill } = s;
  const data = sorted(r.categories);
  let angle = 0;
  const stops = data.map(([, n], i) => {
    const start = angle;
    angle += (n / r.totals.gross) * 360;
    return colors[i % colors.length] + " " + start + "deg " + angle + "deg";
  });
  return (
    <Card title="Spending mix" action={<More label="Details" onClick={() => s.open("Spending")} />}>
      {!data.length ? (
        <p>No gross purchases in this period.</p>
      ) : (
        <>
          <div className="ring" style={{ background: "conic-gradient(" + stops.join(",") + ")" }}>
            <div>
              <small>Gross spend</small>
              <b>{fmt(r.totals.gross)}</b>
            </div>
          </div>
          <div className="legend">
            {data.map(([name, n], i) => (
              <button
                key={name}
                className="row"
                onClick={() => drill({ category: name, kind: "expense" })}
              >
                {dot(i)}
                <span className="grow">{name}</span>
                <small>{((100 * n) / r.totals.gross).toFixed(1)}%</small>
                <b>{fmt(n)}</b>
              </button>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
const modes = [
  "Income & spend",
  "Net flow",
  "Daily spend",
  "Cumulative",
  "Daily pace",
  "Savings",
  "Monthly",
  "Weekly",
];
type Point = { label: string; starts: string; ends: string; value: number; second?: number };
function points(r: Scope["r"], mode: string) {
  const size = days(r),
    monthly =
      mode === "Monthly" ||
      (size > 92 && !["Weekly", "Daily spend", "Daily pace", "Cumulative"].includes(mode));
  const step =
    mode === "Weekly" ? 7 : mode === "Income & spend" && size > 15 ? Math.ceil(size / 8) : 1;
  const out: Point[] = [];
  let running = 0;
  for (let i = 0; i < size;) {
    const starts = day(r.starts, i),
      ym = starts.slice(0, 7);
    const length = Math.min(
      size - i,
      monthly
        ? new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate() -
            Number(starts.slice(-2)) +
            1
        : step,
    );
    const ends = day(starts, length - 1);
    let income = 0,
      spent = 0,
      flow = 0,
      savings = 0,
      observed = false;
    for (let j = 0; j < length; j++) {
      const t: Totals | undefined = r.aggregates[day(starts, j)];
      if (t) {
        income += t.income;
        spent += t.expenditure;
        flow += t.net;
        savings += t.savings;
        observed = true;
      }
    }
    i += length;
    running += spent;
    if (!observed && r.coverage !== "complete") continue;
    const value =
      mode === "Net flow"
        ? flow
        : mode === "Savings"
          ? savings
          : mode === "Cumulative"
            ? running
            : mode === "Daily pace"
              ? Math.round(running / i)
              : spent;
    out.push({
      value,
      starts,
      ends,
      label: monthly ? ym : short(starts),
      ...(["Income & spend", "Monthly"].includes(mode) ? { second: income } : {}),
    });
  }
  return out;
}
export function Trends({ s, wide = false }: { s: Scope; wide?: boolean }) {
  const [mode, set] = useState("Income & spend"),
    [active, focus] = useState<Point>();
  const [page, jump] = useState(0);
  const series = useMemo(() => points(s.r, mode), [s.r, mode]);
  const data = series.slice(page * 31, page * 31 + 31);
  const max = Math.max(1, ...data.flatMap((d) => [Math.abs(d.value), d.second ?? 0]));
  const signed = data.some((d) => d.value < 0);
  const bar = (n: number, second = false) => (
    <span
      style={{
        height: (Math.abs(n) / max) * (signed ? 50 : 100) + "%",
        background: second ? "var(--teal)" : n < 0 ? "#cf5969" : "var(--violet)",
        transform: n < 0 ? "translateY(100%)" : "none",
      }}
    />
  );
  const title = (d: Point) =>
    d.starts +
    (d.ends !== d.starts ? " – " + d.ends : "") +
    " · " +
    (d.second != null ? "Income " + s.fmt(d.second) + " · Spend " : mode + " ") +
    s.fmt(d.value);
  const pair = data[0]?.second != null;
  const drill = (d: Point) =>
    s.drill({
      starts: mode === "Cumulative" || mode === "Daily pace" ? s.r.starts : d.starts,
      ends: d.ends,
    });
  return (
    <Card
      title="Cash flow"
      wide={wide}
      action={
        <select
          aria-label="Chart metric"
          value={mode}
          onChange={(e) => {
            set(e.target.value);
            jump(0);
            focus(undefined);
          }}
        >
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      }
    >
      {mode === "Daily pace" && !s.r.velocity_ratio ? (
        <p>Daily pace requires continuous coverage.</p>
      ) : !data.length ? (
        <p>No activity to chart.</p>
      ) : (
        <>
          <div className="series">
            {pair && <span>{dot(0)}Income</span>}
            <span>
              {dot(1)}
              {pair ? "Adjusted spend" : mode}
            </span>
            {signed && <span>{dot(4)}Negative</span>}
          </div>
          <div className="plot">
            <div className="axis">
              {[1, 0.75, 0.5, 0.25, 0].map((n) => (
                <small key={n}>{s.fmt(Math.round(max * (signed ? 2 * n - 1 : n)))}</small>
              ))}
            </div>
            <div className="pan">
              <div
                className={data.length <= 8 ? "bars fit" : "bars"}
                style={{ minWidth: data.length <= 8 ? 0 : data.length * 54 }}
              >
                {data.map((d) => (
                  <button
                    key={d.starts}
                    aria-label={title(d)}
                    onFocus={() => focus(d)}
                    onMouseEnter={() => focus(d)}
                    onMouseLeave={() => focus(undefined)}
                    onBlur={() => focus(undefined)}
                    onClick={() => drill(d)}
                  >
                    <div style={{ bottom: signed ? "50%" : "0%" }}>
                      {d.second != null && bar(d.second, true)}
                      {bar(d.value)}
                    </div>
                    <small>{d.label}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="hint" role="status">
            {active
              ? title(active)
              : "Select a bar to inspect transactions. " +
                (s.r.coverage === "complete" ? "" : "Unobserved intervals omitted.")}
          </p>
          {series.length > 31 && (
            <Pager page={page} set={jump} more={series.length > (page + 1) * 31} />
          )}
          <details>
            <summary>View chart data</summary>
            {data.map((d) => (
              <button className="row" key={d.starts} onClick={() => drill(d)}>
                {title(d)}
              </button>
            ))}
          </details>
        </>
      )}
    </Card>
  );
}
export function Heatmap({ s }: { s: Scope }) {
  const { r, drill, fmt } = s;
  const labels = Object.keys(r.budgets);
  const [month, set] = useState(labels[0]!);
  const start = month + "-01";
  const peak = Math.max(
    1,
    ...Object.entries(r.aggregates)
      .filter(([k]) => k.length === 10 && k.startsWith(month))
      .map(([, v]) => v.gross),
  );
  return (
    <Card
      title="Purchase calendar"
      action={
        <select aria-label="Calendar month" value={month} onChange={(e) => set(e.target.value)}>
          {labels.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      }
    >
      <div className="calendar">
        {["M", "T", "W", "T", "F", "S", "S"].map((n, i) => (
          <small key={i}>{n}</small>
        ))}
        {Array.from({ length: 31 }, (_, i) => day(start, i))
          .filter((d) => d.startsWith(month))
          .map((d, i) => {
            const t = r.aggregates[d],
              amount = t?.gross ?? 0;
            const title =
              d + " · " + (t || r.coverage === "complete" ? fmt(amount) : "No recorded activity");
            return (
              <button
                key={d}
                disabled={d < r.starts || d > r.ends}
                style={{
                  gridColumnStart: i ? undefined : ((new Date(d).getUTCDay() + 6) % 7) + 1,
                  background:
                    "color-mix(in srgb,var(--teal) " +
                    (5 + (amount / peak) * 38) +
                    "%,var(--panel))",
                }}
                aria-label={title}
                title={title}
                onClick={() => drill({ starts: d, ends: d })}
              >
                {i + 1}
              </button>
            );
          })}
      </div>
      <p>Darker cells show higher gross expenditure. Select a day for its postings.</p>
    </Card>
  );
}
