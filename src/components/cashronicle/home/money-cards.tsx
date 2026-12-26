import { Link } from "@tanstack/react-router";
import { homeData, inr } from "@/mock/home-data";
import { avatarColor } from "./avatar-color";

export function BudgetCard() {
  const pct = Math.min(100, Math.round((homeData.spent / homeData.budget) * 100));
  const left = homeData.budget - homeData.spent;
  return (
    <section className="hm-card hm-budget">
      <h2 className="hm-title" style={{ alignSelf: "flex-start", margin: 0 }}>
        Budget
      </h2>
      <div className="hm-ring">
        <svg viewBox="0 0 100 100" role="img" aria-label={`${pct} percent of budget used`}>
          <circle cx="50" cy="50" r="42" fill="none" stroke="#232A33" strokeWidth="10" />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#E8E21A"
            strokeWidth="10"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${pct} 100`}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <div className="hm-ring-label">
          <b>{pct}%</b>
          <span className="hm-muted">Budget used</span>
        </div>
      </div>
      <p className="hm-muted" style={{ margin: 0 }}>
        {left >= 0 ? `${inr(left)} left this month` : `${inr(left)} over this month`}
      </p>
      <div className="hm-mini">
        <div>
          <small>Income</small>
          <b>{inr(homeData.income)}</b>
        </div>
        <div>
          <small>Expenses</small>
          <b>{inr(homeData.spent)}</b>
        </div>
      </div>
    </section>
  );
}

export function RecentCard() {
  return (
    <section className="hm-card hm-recent">
      <div className="hm-head">
        <h2 className="hm-title">Recent</h2>
        <Link to="/transactions" className="hm-link">
          See all
        </Link>
      </div>
      <ul className="hm-list">
        {homeData.recent.map((t, i) => (
          <li key={t.name}>
            <span className="hm-avatar" style={{ background: avatarColor(i) }}>
              {t.name.charAt(0)}
            </span>
            <span className="hm-list-text">
              <b>{t.name}</b>
              <span>{t.category}</span>
            </span>
            <span className={`hm-amount ${t.amount > 0 ? "hm-amount-in" : ""}`}>
              {t.amount > 0 ? "+" : "-"}
              {inr(t.amount)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
