import { useState } from "react";
import type { Format } from "../twin/model";
import { kinds, controls, type Report } from "./model";
const pct = (v: number | null) => (v === null ? "—" : (100 * v).toFixed(1) + "%");
const colors = ["#14b8a6", "#ec9235", "#9183ec", "#ed658e"];
export function Results({ report, fmt }: { report: Report; fmt: Format }) {
  const { source: s, results, plan: p } = report;
  const [index, set] = useState(0);
  const i = Math.min(index, p.horizon - 1);
  const [cash, toggle] = useState(false);
  const pos = cash ? 1 : 2;
  const values = results.flatMap((r) => r.timeline.map((t) => t[pos]));
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const y = (x: number) => 144 - (132 * (x - lo)) / (hi - lo || 1);
  return (
    <section className="decision-results">
      <h3>Opportunity cost & resilience</h3>
      {report.stale && (
        <strong role="alert">
          Historical replay · source changed. Recalculate a copy to use current records.
        </strong>
      )}
      <p>
        Assumption-driven · {p.horizon} days from {s.day} · {s.currency} {fmt(s.opening)} recorded
        close
      </p>
      {s.warnings.map((w) => (
        <p key={w} role="note">
          {w}
        </p>
      ))}
      <div className="decision-line">
        <button aria-pressed={!cash} onClick={() => toggle(false)}>
          Available funds
        </button>
        <button aria-pressed={cash} onClick={() => toggle(true)}>
          Account balance
        </button>
      </div>
      <figure>
        <small>{fmt(hi)}</small>
        <svg
          role="img"
          aria-label="Projected daily comparison. Use the day slider for exact amounts."
          viewBox="0 0 600 155"
          preserveAspectRatio="none"
        >
          {[12, 78, 144].map((h) => (
            <path key={h} d={"M0 " + h + "h600"} stroke="currentColor" opacity=".12" />
          ))}
          {results.map((r, j) => (
            <polyline
              key={j}
              points={r.timeline
                .map((t, k) => [(600 * k) / Math.max(1, p.horizon - 1), y(t[pos])].join(","))
                .join(" ")}
              fill="none"
              stroke={colors[j]}
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={"M" + (600 * i) / Math.max(1, p.horizon - 1) + " 0v155"}
            stroke="currentColor"
            strokeDasharray="4 4"
          />
        </svg>
        <small>{fmt(lo)}</small>
        <input
          type="range"
          aria-label="Projection day"
          min={0}
          max={p.horizon - 1}
          value={i}
          onChange={(e) => set(+e.target.value)}
        />
        <output>{results[0]?.timeline[i]?.[0]}</output>
      </figure>
      <div className="decision-grid">
        {results.map((r, j) => (
          <article key={j} style={{ borderTop: "4px solid " + colors[j] }}>
            <h4>{r.name}</h4>
            <strong>{fmt(r.timeline[i]![pos])}</strong> on selected day
            <dl>
              {Object.entries({
                "Closing balance": r.closing,
                "Net cash flow": r.net,
                Spending: r.spending,
                "Budget left": r.budget_left,
                "Minimum available": r.minimum,
                "Ending available": r.available,
                "Protected floor": r.reserve,
                "Reserve left": Math.max(0, Math.min(r.reserve, r.available)),
                "Peak recovery need": r.recovery,
                "Δ cost": r.cost_delta,
                "Δ cash flow": r.cash_delta,
                "Δ available": r.liquidity_delta,
              }).map(([label, n]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{n === null ? "—" : fmt(n)}</dd>
                </div>
              ))}
            </dl>
            <p>
              Runway {r.runway} of {p.horizon} days · First shortfall{" "}
              {r.shortfall ?? "none in window"} · Ending reserve covers{" "}
              {r.coverage_days === null ? "unknown duration" : r.coverage_days + " days"} at assumed
              essential spending.
            </p>
            {r.goals.map((g) => (
              <section key={g.id}>
                <b>
                  {g.name} · {g.status}
                </b>
                <progress value={g.funded} max={g.target} />
                {fmt(g.funded)} projected · {fmt(g.gap)} gap
                <p>
                  Required per period {g.required === null ? "no slots" : fmt(g.required)} ·
                  Completion {g.completion ?? "unreached"}{" "}
                  {g.delay_days !== null && " · Δ " + g.delay_days + " days"}
                </p>
              </section>
            ))}
            <details>
              <summary>Monthly net cash flow</summary>
              {Object.entries(r.monthly).map(([m, x]) => (
                <div key={m}>
                  {m} · {fmt(x)}
                </div>
              ))}
            </details>
            <details>
              <summary>Impact & constraints ({r.bindings.length})</summary>
              {!r.bindings.length
                ? "No binding changes"
                : r.bindings.map((v, k) => (
                    <p key={k}>
                      {v.day} · {v.goal} {v.reason} · {fmt(v.amount)}
                    </p>
                  ))}
              <p>
                Increase available funds or lower contributions if constrained. Minimums must fit
                together. Priority 1 funds first after minimums.
              </p>
            </details>
            {r.risk && (
              <section>
                <h4>Conditional frequencies</h4>
                {r.risk.draws} draws · {r.risk.blocks} historical windows
                <p>P10 / median / P90</p>
                {[
                  ["Closing", r.risk.closing],
                  ["Minimum", r.risk.minimum],
                  ["Paired Δ close", r.risk.paired],
                ].map(([k, v]) => (
                  <p key={String(k)}>
                    {String(k)} · {(v as number[]).map(fmt).join(" / ")}
                  </p>
                ))}
                Shortfall {pct(r.risk.shortfall)} · Depletion {pct(r.risk.depleted)} · Over budget{" "}
                {pct(r.risk.overrun)} · Half-sample shortfall change {pct(r.risk.half_change)}
                {Object.entries(r.risk.goals).map(([k, v]) => (
                  <p key={k}>
                    {k} funded · {pct(v)}
                  </p>
                ))}
              </section>
            )}
          </article>
        ))}
      </div>
      <details>
        <summary>Evidence, assumptions & limitations</summary>
        <p>
          p07.1 · {s.model ?? "No sampling"} · {s.zone} · Account {s.account} · Ledger {s.ledger} ·
          Twin {s.twin} · {s.postings} posting records · Snapshot {s.known} · Run{" "}
          {report.calculated}
        </p>
        {Object.entries(controls).map(([k, label]) => (
          <div key={k}>
            {label} · {fmt(p.assumptions[k as keyof typeof controls])}
          </div>
        ))}
        <p>
          Payday {p.assumptions.payday} · Annual inflation {p.assumptions.inflation_bps / 100}% ·
          Seed {p.seed}
        </p>
        {s.goals
          .filter((g) => !g.archived)
          .map((g) => (
            <p key={g.id}>
              {g.name} · {fmt(g.funded)} of {fmt(g.target)} · {fmt(g.planned)} {g.frequency} by{" "}
              {g.deadline} · priority {g.priority} · bounds {fmt(g.minimum)} – {fmt(g.maximum)} ·
              floor {fmt(g.protected)}
            </p>
          ))}
        {p.alternatives.map((b, j) => (
          <p key={j}>
            {b.name} · Spending shift {(b.expense_bps ?? 0) / 100}% ·{" "}
            {b.events
              .map((e) =>
                [
                  kinds[e.kind],
                  e.kind === "delay" ? e.delay + " days" : fmt(e.amount),
                  e.start,
                  e.repeat,
                  e.until,
                ].join(" "),
              )
              .join(" / ")}
          </p>
        ))}
        <p>
          {s.dues.length} scheduled charges · Recorded reserve {fmt(s.reserved)}
        </p>
        {s.dues.map(([d, n, x], k) => (
          <div key={k}>
            {d} · {n} · {fmt(x)}
          </div>
        ))}
        <p>
          Cash changes by receipts less expenses and commitments. Earmarks reduce availability only.
          A negative available balance signals a funding gap. Deltas use the baseline. Sampling
          replaces assumed income and essential spending with paired observed days. Only known
          charges and explicit changes are added. These are conditional scenarios, never guarantees.
        </p>
      </details>
    </section>
  );
}
