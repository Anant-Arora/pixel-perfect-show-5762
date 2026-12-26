import { useState } from "react";
import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Txn } from "@/components/cashronicle/transactions/tx-data";
import {
  bucketKey,
  bucketLabel,
  bucketTitle,
  inr,
  type Bucket,
} from "@/components/cashronicle/transactions/tx-utils";
import { PALETTE, type Stats } from "./in-data";

export function DonutCard({ stats }: { stats: Stats }) {
  const [hover, setHover] = useState<number | null>(null);
  const cats = stats.categories;
  const active = hover !== null ? cats[hover] : undefined;
  let offset = 0;

  return (
    <section className="in-card in-donut-card in-rise" style={{ "--i": 2 } as CSSProperties}>
      <div className="in-card-head">
        <h3>Spending by category</h3>
      </div>
      {cats.length === 0 ? (
        <p className="in-empty">No spending to show yet.</p>
      ) : (
        <div className="in-donut-body">
          <div className="in-donut-wrap">
            <svg
              className="in-donut"
              viewBox="0 0 100 100"
              role="img"
              aria-label="Spending split by category"
            >
              <circle cx="50" cy="50" r="38" fill="none" stroke="#232A33" strokeWidth="12" />
              {cats.map((c, i) => {
                const len = Math.max(0, c.pct - 0.8);
                const node = (
                  <circle
                    key={c.name}
                    className="in-seg"
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={PALETTE[i % PALETTE.length]}
                    pathLength={100}
                    transform="rotate(-90 50 50)"
                    style={
                      {
                        strokeDasharray: `${len} ${100 - len}`,
                        strokeDashoffset: -offset,
                        strokeWidth: hover === i ? 15 : 12,
                        opacity: hover === null || hover === i ? 1 : 0.3,
                        "--i": i,
                      } as CSSProperties
                    }
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                );
                offset += c.pct;
                return node;
              })}
            </svg>
            <div className="in-donut-center">
              <b>{inr(active ? active.total : stats.spent)}</b>
              <span>{active ? active.name : "Total spent"}</span>
            </div>
          </div>
          <ul className="in-legend">
            {cats.map((c, i) => (
              <li
                key={c.name}
                tabIndex={0}
                data-on={hover === i}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                <i className="in-dot" style={{ background: PALETTE[i % PALETTE.length] }} />
                <span>{c.name}</span>
                <em>{c.pct}%</em>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function MerchantsCard({ stats }: { stats: Stats }) {
  const max = Math.max(1, ...stats.merchants.map((m) => m.total));
  return (
    <section className="in-card in-merchants in-rise" style={{ "--i": 2 } as CSSProperties}>
      <div className="in-card-head">
        <h3>Top merchants</h3>
      </div>
      {stats.merchants.length === 0 ? (
        <p className="in-empty">No merchants to show yet.</p>
      ) : (
        <ul className="in-m-list">
          {stats.merchants.map((m, i) => (
            <li key={m.name} className="in-m-row">
              <div className="in-m-top">
                <b>{m.name}</b>
                <span>
                  {inr(m.total)} · {m.visits} {m.visits === 1 ? "visit" : "visits"}
                </span>
              </div>
              <div className="in-m-track">
                <span
                  className="in-m-fill"
                  style={
                    { width: `${Math.max(3, (m.total / max) * 100)}%`, "--i": i } as CSSProperties
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TimeCard({ items, stats }: { items: Txn[]; stats: Stats }) {
  const [mode, setMode] = useState<Bucket>("day");

  const totals = new Map<string, number>();
  for (const t of items) {
    if (t.direction !== "debit") continue;
    const key = bucketKey(t.date, mode);
    totals.set(key, (totals.get(key) ?? 0) + t.amount);
  }
  const keys = [...totals.keys()].sort().slice(mode === "day" ? -31 : -13);
  const max = Math.max(1, ...keys.map((k) => totals.get(k) ?? 0));

  const last = stats.monthTotals[stats.monthTotals.length - 1];
  const prev = stats.monthTotals[stats.monthTotals.length - 2];
  let trend: string | null = null;
  if (last && prev && prev.total > 0) {
    const pct = Math.round(((last.total - prev.total) / prev.total) * 100);
    trend = `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% vs previous month`;
  }

  return (
    <section className="in-card in-time in-rise" style={{ "--i": 3 } as CSSProperties}>
      <div className="in-card-head">
        <h3>Spending over time</h3>
        <div className="in-seg-ctl" role="group" aria-label="Chart grouping">
          <button type="button" aria-pressed={mode === "day"} onClick={() => setMode("day")}>
            Days
          </button>
          <button type="button" aria-pressed={mode === "week"} onClick={() => setMode("week")}>
            Weeks
          </button>
        </div>
      </div>
      {trend ? <span className="in-trend">{trend}</span> : null}
      {keys.length === 0 ? (
        <p className="in-empty">No spending to chart yet.</p>
      ) : (
        <div className="in-bars">
          {keys.map((key, i) => {
            const value = totals.get(key) ?? 0;
            return (
              <div key={key} className="in-bar" title={`${bucketTitle(key, mode)}: ${inr(value)}`}>
                <span className="in-bar-track">
                  <span
                    className="in-bar-fill"
                    style={
                      { height: `${Math.max(4, (value / max) * 100)}%`, "--i": i } as CSSProperties
                    }
                  />
                </span>
                <span className="in-bar-label">{bucketLabel(key, mode)}</span>
              </div>
            );
          })}
        </div>
      )}
      <p className="in-fine">
        {trend
          ? "Compared with the previous month in your data. The latest month may be partial."
          : "One month of data: this is a snapshot, not a trend. Upload another month to compare."}
      </p>
    </section>
  );
}

export function CalendarCard({ items, stats }: { items: Txn[]; stats: Stats }) {
  const months = stats.months;
  const [idx, setIdx] = useState<number | null>(null);
  const current = idx === null ? months.length - 1 : Math.min(idx, months.length - 1);
  const month = months[current];

  if (!month) {
    return (
      <section className="in-card in-cal in-rise" style={{ "--i": 3 } as CSSProperties}>
        <div className="in-card-head">
          <h3>Spending calendar</h3>
        </div>
        <p className="in-empty">No spending to show yet.</p>
      </section>
    );
  }

  const [yr, mo] = month.split("-").map(Number);
  const year = yr ?? 1970;
  const monthNum = mo ?? 1;
  const first = new Date(year, monthNum - 1, 1).getDay();
  const days = new Date(year, monthNum, 0).getDate();
  const daily: number[] = new Array<number>(days).fill(0);
  for (const t of items) {
    if (t.direction !== "debit" || !t.date.startsWith(month)) continue;
    const d = Number(t.date.slice(8, 10)) - 1;
    if (d >= 0 && d < days) daily[d] = (daily[d] ?? 0) + t.amount;
  }
  const max = Math.max(1, ...daily);
  const total = daily.reduce((a, b) => a + b, 0);
  const label = new Date(year, monthNum - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
  const cells: (number | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];

  return (
    <section className="in-card in-cal in-rise" style={{ "--i": 3 } as CSSProperties}>
      <div className="in-card-head">
        <h3>Spending calendar</h3>
        <div className="in-cal-nav">
          <button
            type="button"
            aria-label="Previous month"
            disabled={current <= 0}
            onClick={() => setIdx(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <span>{label}</span>
          <button
            type="button"
            aria-label="Next month"
            disabled={current >= months.length - 1}
            onClick={() => setIdx(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="in-cal-grid" role="img" aria-label={`Daily spending in ${label}`}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="in-cal-h">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`e${i}`} />;
          const v = daily[day - 1] ?? 0;
          const style =
            v > 0
              ? {
                  background: `rgba(232,226,26,${(0.14 + 0.76 * (v / max)).toFixed(2)})`,
                  color: v / max > 0.45 ? "#11150A" : "#F2F5F7",
                }
              : undefined;
          return (
            <span
              key={day}
              className="in-cal-d"
              style={style}
              title={`${label}, day ${day}: ${inr(v)}`}
            >
              {day}
            </span>
          );
        })}
      </div>
      <p className="in-fine">Darker days mean higher spending · month total {inr(total)}</p>
    </section>
  );
}
