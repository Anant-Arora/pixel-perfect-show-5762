import { inr } from "@/mock/home-data";
import { calendarMonth, dailySpend, goal, upcoming } from "@/mock/home-side-data";
import { avatarColor } from "./avatar-color";

export function UpcomingCard() {
  return (
    <section className="hm-card">
      <h2 className="hm-title">Coming up</h2>
      <ul className="hm-list">
        {upcoming.map((u, i) => (
          <li key={u.name}>
            <span className="hm-avatar" style={{ background: avatarColor(i) }}>
              {u.name.charAt(0)}
            </span>
            <span className="hm-list-text">
              <b>{u.name}</b>
              <span>in {u.inDays} days</span>
            </span>
            <span className="hm-amount">{inr(u.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="hm-muted" style={{ marginTop: 12 }}>
        Possible recurring payments, based on your data.
      </p>
    </section>
  );
}

export function CalendarCard() {
  const { year, month, label } = calendarMonth;
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const max = Math.max(1, ...dailySpend);
  const total = dailySpend.reduce((a, b) => a + b, 0);
  const cells: (number | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  return (
    <section className="hm-card">
      <div className="hm-head">
        <h2 className="hm-title">Spending calendar</h2>
        <span className="hm-muted">{label}</span>
      </div>
      <div className="hm-cal" role="img" aria-label={`Daily spending in ${label}`}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="hm-cal-h">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`e${i}`} />;
          const v = dailySpend[day - 1] ?? 0;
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
              className="hm-cal-d"
              style={style}
              title={`${label}, day ${day}: ${inr(v)}`}
            >
              {day}
            </span>
          );
        })}
      </div>
      <p className="hm-muted" style={{ marginTop: 10 }}>
        Darker days mean higher spending · total {inr(total)}
      </p>
    </section>
  );
}

export function GoalCard() {
  const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100));
  return (
    <section className="hm-card">
      <h2 className="hm-title">Savings goal</h2>
      <p style={{ margin: "0 0 10px", fontSize: 14 }}>{goal.name}</p>
      <div className="hm-bar">
        <i style={{ width: `${pct}%` }} />
      </div>
      <p className="hm-muted" style={{ marginTop: 10 }}>
        {inr(goal.saved)} of {inr(goal.target)} · {pct}%
      </p>
    </section>
  );
}
