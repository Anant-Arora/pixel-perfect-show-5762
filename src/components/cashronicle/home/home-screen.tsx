import "./home.css";
import { homeData } from "@/mock/home-data";
import { HeroCard, QuickActions } from "./hero-and-actions";
import { BuyCard, NudgeCard } from "./buy-and-nudge";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function HomeScreen({ name }: { name?: string }) {
  return (
    <div className="hm-root">
      <header className="hm-greet">
        <h1>{greeting()}, {name || homeData.user}</h1>
        <p>Here is your month at a glance</p>
      </header>
      <div className="hm-grid">
        <HeroCard />
        <BuyCard />
        <NudgeCard />
        <QuickActions />
        {/* Steps 6 to 10 add the remaining cards here */}
      </div>
    </div>
  );
}