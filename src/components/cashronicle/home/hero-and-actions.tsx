import { Link } from "@tanstack/react-router";
import { BarChart3, MessageCircle, ShoppingBag, Upload } from "lucide-react";
import { homeData, inr } from "@/mock/home-data";
import { useCountUp } from "./use-count-up";

export function HeroCard() {
  const spent = useCountUp(homeData.spent);
  const max = Math.max(...homeData.bars);
  const down = homeData.changePct < 0;
  return (
    <section className="hm-card hm-hero">
      <div>
        <span className="hm-chip">Spent this month</span>
        <div className="hm-hero-amount">{inr(spent)}</div>
        <span className="hm-chip">
          {down ? "▼" : "▲"} {Math.abs(homeData.changePct)}% vs last month
        </span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 12,
        }}
      >
        <div className="hm-bars">
          {homeData.bars.map((b, i) => (
            <span
              key={i}
              style={{ height: `${(b / max) * 100}%`, animationDelay: `${300 + i * 60}ms` }}
            />
          ))}
        </div>
        <span className="hm-chip">{homeData.period}</span>
      </div>
    </section>
  );
}

export function QuickActions() {
  return (
    <nav className="hm-card hm-actions" aria-label="Quick actions">
      <Link to="/upload" className="hm-action">
        <i>
          <Upload size={22} />
        </i>
        Upload
      </Link>
      <button
        type="button"
        className="hm-action"
        onClick={() =>
          document.getElementById("hm-buy")?.scrollIntoView({ behavior: "smooth", block: "center" })
        }
      >
        <i>
          <ShoppingBag size={22} />
        </i>
        Should I buy?
      </button>
      <Link to="/ask" className="hm-action">
        <i>
          <MessageCircle size={22} />
        </i>
        Ask AI
      </Link>
      <Link to="/insights" className="hm-action">
        <i>
          <BarChart3 size={22} />
        </i>
        Insights
      </Link>
    </nav>
  );
}
