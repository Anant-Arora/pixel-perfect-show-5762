import type { CSSProperties } from "react";
import type { Txn } from "./tx-data";
import { bucketKey, bucketLabel, bucketTitle, inr, type Bucket } from "./tx-utils";

export function SpendChart(props: {
  items: Txn[];
  mode: Bucket;
  onMode: (mode: Bucket) => void;
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const { items, mode, onMode, selected, onSelect } = props;

  const totals = new Map<string, number>();
  for (const t of items) {
    if (t.direction !== "debit") continue;
    const key = bucketKey(t.date, mode);
    totals.set(key, (totals.get(key) ?? 0) + t.amount);
  }
  const keys = [...totals.keys()].sort().slice(mode === "day" ? -31 : -13);
  const max = Math.max(1, ...keys.map((k) => totals.get(k) ?? 0));

  return (
    <section className="tx-card tx-rise" style={{ "--i": 4 } as CSSProperties}>
      <div className="tx-card-head">
        <h3>Spending over time</h3>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {selected ? (
            <button type="button" className="tx-clear" onClick={() => onSelect(null)}>
              {bucketTitle(selected, mode)} ✕
            </button>
          ) : null}
          <div className="tx-seg" role="group" aria-label="Chart grouping">
            <button type="button" aria-pressed={mode === "day"} onClick={() => onMode("day")}>
              Days
            </button>
            <button type="button" aria-pressed={mode === "week"} onClick={() => onMode("week")}>
              Weeks
            </button>
          </div>
        </div>
      </div>

      {keys.length === 0 ? (
        <p className="tx-empty-chart">No spending to chart for these filters.</p>
      ) : (
        <div className="tx-bars" data-has-selection={selected !== null}>
          {keys.map((key, i) => {
            const value = totals.get(key) ?? 0;
            return (
              <button
                key={key}
                type="button"
                className="tx-bar"
                aria-pressed={selected === key}
                aria-label={`${bucketTitle(key, mode)}: ${inr(value)} spent`}
                title={`${bucketTitle(key, mode)}: ${inr(value)}`}
                onClick={() => onSelect(selected === key ? null : key)}
              >
                <span className="tx-bar-track">
                  <span
                    className="tx-bar-fill"
                    style={
                      { height: `${Math.max(4, (value / max) * 100)}%`, "--i": i } as CSSProperties
                    }
                  />
                </span>
                <span className="tx-bar-label">{bucketLabel(key, mode)}</span>
              </button>
            );
          })}
        </div>
      )}
      <p className="tx-chart-note">
        Tap a bar to see only that {mode === "day" ? "day" : "week"}. Bars add up spending only.
      </p>
    </section>
  );
}
