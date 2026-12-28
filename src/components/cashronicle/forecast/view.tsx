import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { Card, Retry, Wait } from "../ledger/parts";
import { day, iso } from "../ledger/model";
import type { Format } from "../twin/model";
import "./forecast.css";

interface Band {
  floor: number;
  low: number;
  median: number;
  high: number;
  ceiling: number;
  seasonal: number;
  method: string;
  coverage: number;
  raw: number;
  adjustment: number;
  contributions?: Record<string, number>;
}
type Step = {
  day: string;
  due: number;
  mean_close: number | null;
  low: number | null;
  high: number | null;
};
export interface Result {
  owner: string;
  account: string;
  currency: string;
  end: string;
  start: string | null;
  known: string;
  version: string;
  horizon: number;
  days: number;
  status: string;
  reasons: string[];
  ledger_revision: number;
  revision: number;
  observed_spend: number | null;
  confirmed: number;
  samples: number;
  expected: Record<string, number>;
  bands: Record<string, Band>;
  trajectory: Step[];
  categories: Record<string, number>;
  risks: Record<string, number>;
  accuracy: Record<string, number>;
  evidence: Record<string, number | null>;
}
type Props = {
  owner: string;
  account: string;
  revision: number;
  twin?: number;
  currency: string;
  end: string;
  budget?: number | undefined;
  fmt: Format;
  hidden: boolean;
};
const names: Record<string, string> = {
  income: "Income",
  spend: "Spending",
  net: "Net cash flow",
  balance: "Closing balance",
  liquidity: "Available liquidity",
  negative: "Negative closing liquidity",
  deficit: "Cash flow deficit",
  before_income: "Shortfall before next income",
  category: "Groceries above usual pace",
  pressure: "A day above the historical 95th percentile",
  budget: "Over budget by month end",
};
const pct = (v: number) => (100 * v).toFixed(1) + "%";
const methods: Record<string, string> = {
  joint: "Joint historical blocks",
  ridge: "Regularised linear regression",
  median: "Rolling median",
};
function Ribbon({ rows, fmt }: { rows: Step[]; fmt: Format }) {
  const [index, set] = useState(0);
  const v = rows.flatMap((r) => [r.low!, r.high!, r.mean_close!]);
  const min = Math.min(...v),
    span = Math.max(...v) - min || 1;
  const x = (i: number) => (600 * i) / Math.max(1, rows.length - 1);
  const y = (z: number) => 142 - (130 * (z - min)) / span;
  const points = (k: "low" | "high" | "mean_close") => rows.map((r, i) => x(i) + "," + y(r[k]!));
  const focus = rows[index] ?? rows[0]!;
  return (
    <div className="fc-chart">
      <strong>Balance scenarios</strong>
      <p>Mean close and middle 80% of historical paths. These daily ranges are uncalibrated.</p>
      <svg
        viewBox="-5 0 610 155"
        role="img"
        aria-label="Projected balance with historical scenario range"
      >
        {[12, 77, 142].map((a) => (
          <path
            key={a}
            d={"M0 " + a + "H600"}
            stroke="currentColor"
            opacity=".14"
            strokeDasharray="3 5"
          />
        ))}
        <polygon
          points={[...points("low"), ...points("high").reverse()].join(" ")}
          fill="var(--teal)"
          opacity=".19"
        />
        <polyline
          points={points("mean_close").join(" ")}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
        />
        {rows.map((r, i) =>
          r.due > 0 ? (
            <circle key={r.day} cx={x(i)} cy={y(r.mean_close!)} r="5" fill="currentColor" />
          ) : null,
        )}
        <path d={"M" + x(index) + " 0v150"} stroke="currentColor" strokeDasharray="4 4" />
      </svg>
      <input
        type="range"
        aria-label="Forecast day"
        min={0}
        max={rows.length - 1}
        value={index}
        onChange={(e) => set(+e.target.value)}
      />
      <output>
        {focus.day} · {fmt(focus.mean_close)} · Range {fmt(focus.low)} – {fmt(focus.high)} · Due{" "}
        {fmt(focus.due)}
      </output>
    </div>
  );
}

export function Results({ r, fmt }: { r: Result; fmt: Format }) {
  const cash = (v: number) => fmt(Math.round(v));
  return (
    <div className="fc-result">
      <p role="status">
        {r.status.toUpperCase()} · {r.days} covered days · {r.start} through {r.end}
      </p>
      {r.reasons.map((s) => (
        <p key={s}>{s}</p>
      ))}
      {r.samples > 0 && (
        <>
          <div className="fc-stats">
            {Object.entries(r.bands).map(([k, b]) => (
              <article key={k}>
                <small>{names[k]} · median</small>
                <strong>{fmt(b.median)}</strong>
                <p>Scenario mean {cash(r.expected[k]!)}</p>
                <span>
                  80% · {fmt(b.low)} – {fmt(b.high)}
                </span>
                <details>
                  <summary>Why this estimate?</summary>
                  <p>
                    {methods[b.method]} · {r.horizon} days · {r.version}
                  </p>
                  <p>
                    Base {cash(b.raw)} · adjustment including known payments {cash(b.adjustment)} ·
                    seasonal comparison {fmt(b.seasonal)}
                  </p>
                  <p>
                    95% range {fmt(b.floor)} – {fmt(b.ceiling)}. Synthetic 80% coverage{" "}
                    {pct(b.coverage)}.
                  </p>
                  {b.contributions && Object.keys(b.contributions).length > 0 && (
                    <details>
                      <summary>Linear contributions to base</summary>
                      {Object.entries(b.contributions).map(([term, value]) => (
                        <div className="row" key={term}>
                          {term}
                          <b>{cash(value)}</b>
                        </div>
                      ))}
                      <small>Rounded terms describe the fitted model, not causes.</small>
                    </details>
                  )}
                </details>
              </article>
            ))}
          </div>
          <p>
            Previous {r.horizon} days spent {fmt(r.observed_spend)} · Confirmed upcoming payments{" "}
            {fmt(r.confirmed)} included once. Individual medians need not add up.
          </p>
          {r.trajectory[0]?.mean_close != null ? (
            <Ribbon rows={r.trajectory} fmt={fmt} />
          ) : (
            <p>Balance projection requires a verified opening balance and statement coverage.</p>
          )}
          {r.trajectory
            .filter((d) => d.due > 0 || (d.low != null && d.low < 0))
            .map((d) => (
              <p key={d.day}>
                {d.day} · Due {fmt(d.due)}{" "}
                {d.low != null && d.low < 0 ? "· Lower scenario below zero" : ""}
              </p>
            ))}
          <details open>
            <summary>Risk scenarios · {r.samples} overlapping paths</summary>
            <p>
              Historical frequencies, not personal guarantees. A path without income uses the full
              horizon for shortfalls.
            </p>
            {Object.entries(r.risks).map(([k, v]) => (
              <div className="row" key={k}>
                {names[k]}
                <b>{pct(v)}</b>
              </div>
            ))}
            {r.risks["budget"] == null && (
              <p>Budget risk requires a monthly limit and a window covering the remaining month.</p>
            )}
          </details>
          <details>
            <summary>Category outlook and spending changes</summary>
            <p>Mean across paths · change compares the last two 30-day periods.</p>
            {Object.entries(r.categories).map(([k, v]) => (
              <div className="row" key={k}>
                {k}
                <b>
                  {cash(v)}{" "}
                  {r.evidence["change/" + k] != null
                    ? " · Δ " + cash(r.evidence["change/" + k]!)
                    : ""}
                </b>
              </div>
            ))}
            <p>
              Recent daily pace {cash(r.evidence["spend_30_mean"]!)} · Previous week daily pace{" "}
              {cash(r.evidence["spend_7_mean"]!)}. Associations do not establish causes.
            </p>
          </details>
          {Object.entries(r.accuracy).map(([k, v]) => (
            <p key={k}>
              {names[k]} · observed minus reconstructed median {fmt(v)}
            </p>
          ))}
          <small>
            Information cutoff {r.known} · Twin revision {r.revision}
          </small>
        </>
      )}
    </div>
  );
}
export function ForecastPanel(p: Props) {
  const [h, set] = useState(7),
    [show, expand] = useState(false),
    [history, past] = useState(false);
  const end = history ? day(p.end, -h - 1) : p.end;
  const q = useQuery({
    queryKey: [
      "ledger",
      p.owner,
      "forecast",
      p.account,
      p.revision,
      p.twin,
      p.currency,
      end,
      h,
      p.budget,
      history,
    ],
    enabled: show && !p.hidden,
    retry: false,
    gcTime: 0,
    refetchInterval: 60000,
    queryFn: async ({ signal }) => {
      const r = await apiRequest<Result>(
        "/v1/accounts/" + p.account + "/forecast" + (history ? "/history" : ""),
        {
          method: "POST",
          signal,
          body: JSON.stringify({
            end,
            horizon: h,
            ...(!history && { budget: p.budget, revision: p.revision, twin_revision: p.twin }),
          }),
        },
      );
      if (
        r.owner !== p.owner ||
        r.account !== p.account ||
        r.currency !== p.currency ||
        r.end !== end ||
        r.horizon !== h ||
        (!history &&
          (r.ledger_revision !== p.revision || (p.twin !== undefined && r.revision !== p.twin)))
      )
        throw Error("Snapshot changed. Refresh the dashboard.");
      return r;
    },
  });
  if (p.hidden) return null;
  return (
    <Card
      title="Forecast"
      wide
      action={
        <button aria-expanded={show} onClick={() => expand(!show)}>
          {show ? "Close" : "Explore outlook"}
        </button>
      }
    >
      {show ? (
        <>
          <div className="fc-controls">
            {[7, 30].map((v) => (
              <button key={v} aria-pressed={h === v} onClick={() => set(v)}>
                {v} days
              </button>
            ))}
            <button aria-pressed={history} onClick={() => past(!history)}>
              Replay past estimate
            </button>
          </div>
          <p>
            {history
              ? "Reconstructed as known at that close. Accuracy requires later observed statements."
              : "Using current information."}{" "}
            Window starts {day(end, 1)}.
          </p>
          {end > iso(new Date()) ? (
            <p>Select a period ending today or earlier.</p>
          ) : q.isError ? (
            <Retry error={q.error} retry={q.refetch} />
          ) : q.isPending || q.isFetching ? (
            <Wait />
          ) : (
            <Results key={end + h} r={q.data} fmt={p.fmt} />
          )}
        </>
      ) : (
        <p>Explore spending, cash flow and the range of possible balances after {p.end}.</p>
      )}
    </Card>
  );
}
