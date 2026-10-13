import { homeData, inr } from "@/mock/home-data";

const COLORS = ["#E8E21A", "#27B59A", "#F5A524", "#8B95A1"];
export const avatarColor = (i: number) => COLORS[i % COLORS.length] ?? "#27B59A";

export function TopSpendingCard() {
  const total = homeData.categories.reduce((sum, c) => sum + c.pct, 0);
  let offset = 0;
  return (
    <section className="hm-card hm-top">
      <h2 className="hm-title">Top spending</h2>
      <div className="hm-gauge">
        <svg viewBox="0 0 140 80" role="img" aria-label="Share of spending by top categories">
          <path className="hm-gauge-track" d="M 10 70 A 60 60 0 0 1 130 70" pathLength={100} />
          {homeData.categories.map((c) => {
            const segment = (
              <path
                key={c.name}
                d="M 10 70 A 60 60 0 0 1 130 70"
                pathLength={100}
                stroke={c.color}
                strokeDasharray={`${c.pct - 1} ${101 - c.pct}`}
                strokeDashoffset={-offset}
              />
            );
            offset += c.pct;
            return segment;
          })}
        </svg>
        <div className="hm-gauge-label"><b>{total}%</b><span>top 3 categories</span></div>
      </div>
      <ul className="hm-legend">
        {homeData.categories.map((c) => (
          <li key={c.name}>
            <i className="hm-dot" style={{ background: c.color }} />
            {c.name}
            <b>{c.pct}%</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RecurringCard() {
  return (
    <section className="hm-card hm-recurring">
      <div className="hm-head">
        <h2 className="hm-title">Possible recurring</h2>
      </div>
      <ul className="hm-list">
        {homeData.recurring.map((r, i) => (
          <li key={r.name}>
            <span className="hm-avatar" style={{ background: avatarColor(i) }}>{r.name.charAt(0)}</span>
            <span className="hm-list-text">
              <b>{r.name}</b>
              <span>{inr(r.amount)} · {r.freq}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="hm-muted" style={{ marginTop: 12 }}>
        Based on the uploaded data. You decide what to keep.
      </p>
    </section>
  );
}