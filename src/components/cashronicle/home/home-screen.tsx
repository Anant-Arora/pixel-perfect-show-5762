import { demoMode } from "@/lib/supabase";
import "./home.css";
import { homeData } from "@/mock/home-data";
import { statementInfo } from "@/mock/home-side-data";
import { HeroCard, QuickActions } from "./hero-and-actions";
import { BuyCard, NudgeCard } from "./buy-and-nudge";
import { TopSpendingCard, RecurringCard } from "./insight-cards";
import { BudgetCard, RecentCard } from "./money-cards";
import { AskBar } from "./ask-bar";
import { CalendarCard, GoalCard, UpcomingCard } from "./side-panel";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function today() {
  return new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
}

export function HomeScreen({ name }: { name?: string }) {
  if (!demoMode)
    return (
      <div className="hm-root">
        <header className="hm-greet">
          <span className="hm-date">{today()}</span>
          <h1>
            {greeting()}, {name}
          </h1>
          <p>Manage permissions in Settings before importing a synthetic statement.</p>
        </header>
        <QuickActions />
        <AskBar />
      </div>
    );
  return (
    <div className="hm-root">
      <div className="hm-glow" aria-hidden />
      <header className="hm-greet">
        <span className="hm-date">{today()}</span>
        <h1>
          {greeting()}, {name || homeData.user}
        </h1>
        <p>{homeData.categories[0]?.name ?? "Spending"} is your top category this month.</p>
        <div className="hm-meta">
          <span>{statementInfo.source}</span>
          <span>{statementInfo.range}</span>
          <span>{statementInfo.count} transactions</span>
          <span>{statementInfo.updated}</span>
        </div>
      </header>

      <div className="hm-layout">
        <div className="hm-grid">
          <HeroCard />
          <BuyCard />
          <NudgeCard />
          <QuickActions />
          <TopSpendingCard />
          <RecurringCard />
          <BudgetCard />
          <RecentCard />
          <AskBar />
        </div>
        <aside className="hm-aside" aria-label="More details">
          <UpcomingCard />
          <CalendarCard />
          <GoalCard />
        </aside>
      </div>

      <p className="hm-muted" style={{ textAlign: "center" }}>
        Prototype using demo data. Not financial advice.
      </p>
    </div>
  );
}
