import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { FileUp, RotateCcw } from "lucide-react";
import "./insights.css";
import { fetchTransactions, type Txn } from "@/components/cashronicle/transactions/tx-data";
import { getInsights } from "@/lib/api";
import { buildLocalInsights, computeStats, normalizeInsights, type InsightsView } from "./in-data";
import { CalendarCard, DonutCard, MerchantsCard, TimeCard } from "./in-charts";
import {
  FactsCard,
  LimitsCard,
  ObservationsCard,
  PersonaCard,
  PrivacyCard,
  RecurringCard,
  ReviewCard,
  StatsRow,
  SummaryCard,
  type ObsItem,
} from "./in-cards";

async function runInsights(): Promise<unknown> {
  return getInsights();
}

function mergeView(
  ai: InsightsView | null,
  local: InsightsView,
): { view: InsightsView; badge: string } {
  const readable = ai !== null && (ai.summary !== "" || ai.observations.length > 0);
  if (!ai || !readable) return { view: local, badge: "Rule-based" };
  return {
    view: {
      summary: ai.summary || local.summary,
      observations: ai.observations.length ? ai.observations : local.observations,
      suggestions: ai.suggestions.length ? ai.suggestions : local.suggestions,
      facts: ai.facts.length ? ai.facts : local.facts,
      limitations: ai.limitations.length ? ai.limitations : local.limitations,
      source: ai.source,
    },
    badge:
      ai.source === "gemini"
        ? "AI-written"
        : ai.source === "fallback"
          ? "Rule-based"
          : "From your summary",
  };
}

const now = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

export function InsightsScreen() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Txn[]>([]);
  const [demo, setDemo] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [ai, setAi] = useState<InsightsView | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(false);
  const [updated, setUpdated] = useState("");

  const stats = useMemo(() => computeStats(items), [items]);
  const local = useMemo(() => buildLocalInsights(stats), [stats]);
  const { view, badge } = mergeView(ai, local);

  const loadAi = useCallback(async (isDemo: boolean) => {
    setAiError(false);
    if (isDemo) {
      setAi(null);
      setUpdated(now());
      return;
    }
    setAiLoading(true);
    try {
      setAi(normalizeInsights(await runInsights()));
      setUpdated(now());
    } catch {
      setAi(null);
      setAiError(true);
    } finally {
      setAiLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await fetchTransactions();
      setItems(result.items);
      setDemo(result.demo);
      setStatus("ready");
      void loadAi(result.demo);
    } catch {
      setStatus("error");
    }
  }, [loadAi]);

  useEffect(() => {
    void load();
  }, [load]);

  function askAbout(question: string) {
    try {
      sessionStorage.setItem("cr-pending-question", question);
    } catch {
      /* storage can be unavailable; the chat page simply opens empty */
    }
    void navigate({ to: "/ask" });
  }

  const obsItems: ObsItem[] = [
    ...view.observations.map((o): ObsItem => ({ kind: "observation", text: o.text, fact: o.fact })),
    ...view.suggestions.map((o): ObsItem => ({ kind: "idea", text: o.text, fact: o.fact })),
  ];

  const dates = items.map((t) => t.date).sort();
  const period = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : "";

  return (
    <div className="in-root">
      <div className="in-glow" aria-hidden />

      <header className="in-top in-rise">
        <span className="in-eyebrow">Insights</span>
        <h2>What your spending says</h2>
        <p>
          {status === "ready" && items.length > 0
            ? `${stats.count} transactions · ${period} · ${stats.months.length} ${stats.months.length === 1 ? "month" : "months"} analysed`
            : "Gentle observations from your uploaded statement."}
          {demo && status === "ready" ? <span className="in-tag">Demo data</span> : null}
        </p>
      </header>

      {status === "loading" ? (
        <div className="in-wrap" role="status" aria-label="Loading insights">
          <div className="in-main" style={{ gridTemplateAreas: "none" }}>
            <div className="in-block" style={{ gridColumn: "1 / -1" }} />
            <div className="in-block" />
            <div className="in-block" />
            <div className="in-block" />
            <div className="in-block" />
          </div>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="in-wrap">
          <div className="in-card">
            <div className="in-state" role="alert">
              <span className="in-state-ico">
                <RotateCcw size={24} aria-hidden />
              </span>
              <h3>We couldn't load your insights</h3>
              <p>Something went wrong while loading. Your data is safe. Please try again.</p>
              <button type="button" className="in-btn" onClick={() => void load()}>
                Try again
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <div className="in-wrap">
          <div className="in-card">
            <div className="in-state">
              <span className="in-state-ico">
                <FileUp size={24} aria-hidden />
              </span>
              <h3>No insights yet</h3>
              <p>Upload a bank statement CSV and your charts and observations will appear here.</p>
              <Link to="/upload" className="in-btn">
                <FileUp size={16} aria-hidden /> Upload a statement
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <div className="in-wrap">
          <div className="in-main">
            <SummaryCard
              view={view}
              badge={badge}
              loading={aiLoading}
              error={aiError}
              updated={updated}
              onRefresh={() => void load()}
            />
            <StatsRow stats={stats} />
            <DonutCard stats={stats} />
            <MerchantsCard stats={stats} />
            <TimeCard items={items} stats={stats} />
            <CalendarCard items={items} stats={stats} />
            <RecurringCard items={stats.recurring} onAsk={askAbout} />
            <ReviewCard items={stats.review} onAsk={askAbout} />
            <ObservationsCard items={obsItems} onAsk={askAbout} />
          </div>
          <aside className="in-aside" aria-label="More about these insights">
            <PersonaCard persona={stats.persona} />
            <LimitsCard items={view.limitations} />
            <FactsCard items={view.facts} />
            <PrivacyCard />
          </aside>
        </div>
      ) : null}
    </div>
  );
}
