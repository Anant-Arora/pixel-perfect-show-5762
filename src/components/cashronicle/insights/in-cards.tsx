import { useRef } from "react";
import type { CSSProperties } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  MessageCircle,
  PieChart,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { useAnimatedNumber } from "@/components/cashronicle/nudge/use-animated-number";
import { inr, longDate } from "@/components/cashronicle/transactions/tx-utils";
import type { InsightsView, Persona, RecurringItem, ReviewItem, Stats } from "./in-data";

type Ask = (question: string) => void;

export function SummaryCard(props: {
  view: InsightsView;
  badge: string;
  loading: boolean;
  error: boolean;
  updated: string;
  onRefresh: () => void;
}) {
  const { view, badge, loading, error, updated, onRefresh } = props;
  return (
    <section
      className="in-card in-summary in-summary-card in-rise"
      style={{ "--i": 0 } as CSSProperties}
    >
      <div className="in-card-head">
        <h3>
          <Sparkles size={16} color="#E8E21A" aria-hidden /> Your spending in a nutshell
        </h3>
        <div className="in-head-actions">
          <span className="in-badge">{badge}</span>
          <button
            type="button"
            className="in-refresh"
            onClick={onRefresh}
            disabled={loading}
            aria-busy={loading}
          >
            <RefreshCw size={14} className={loading ? "in-spin" : ""} aria-hidden /> Refresh
          </button>
        </div>
      </div>
      {loading ? (
        <div className="in-skel" role="status" aria-label="Processing your summary">
          <i />
          <i />
          <i />
        </div>
      ) : (
        <p className="in-summary-text">{view.summary}</p>
      )}
      {error ? (
        <p className="in-note" role="alert">
          We couldn't reach the AI just now, so this is a rule-based summary from your data. Try
          Refresh in a moment.
        </p>
      ) : null}
      <p className="in-fine">
        {updated ? `Updated ${updated} · ` : ""}Based on your uploaded statement. Not financial
        advice.
      </p>
    </section>
  );
}

export function StatsRow({ stats }: { stats: Stats }) {
  const spent = useAnimatedNumber(stats.spent);
  const received = useAnimatedNumber(stats.received);
  const count = useAnimatedNumber(stats.count);
  return (
    <div className="in-stats in-stats-row in-rise" style={{ "--i": 1 } as CSSProperties}>
      <div className="in-stat">
        <small>Spent</small>
        <b>{inr(spent)}</b>
      </div>
      <div className="in-stat">
        <small>Received</small>
        <b>{inr(received)}</b>
      </div>
      <div className="in-stat">
        <small>Top category</small>
        <b>{stats.topCategory ? stats.topCategory.name : "—"}</b>
      </div>
      <div className="in-stat">
        <small>Transactions</small>
        <b>{count}</b>
      </div>
    </div>
  );
}

export interface ObsItem {
  kind: "observation" | "idea";
  text: string;
  fact?: string | undefined;
}

const ICONS = [PieChart, Store, CalendarDays, Repeat, Eye, TrendingUp];

export function ObservationsCard({ items, onAsk }: { items: ObsItem[]; onAsk: Ask }) {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

  return (
    <section className="in-card in-obs-card in-rise" style={{ "--i": 4 } as CSSProperties}>
      <div className="in-card-head">
        <h3>
          <Eye size={16} color="#27B59A" aria-hidden /> What we noticed
        </h3>
        <div className="in-arrows">
          <button type="button" aria-label="Scroll left" onClick={() => scroll(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" aria-label="Scroll right" onClick={() => scroll(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="in-empty">Observations will appear here once there is enough data.</p>
      ) : (
        <div className="in-swipe" ref={row}>
          {items.map((o, i) => {
            const Icon = o.kind === "idea" ? Lightbulb : (ICONS[i % ICONS.length] ?? Eye);
            return (
              <article
                key={`${o.kind}-${i}`}
                className="in-ob"
                data-kind={o.kind}
                style={{ "--i": i } as CSSProperties}
              >
                <span className="in-ob-ico">
                  <Icon size={20} aria-hidden />
                </span>
                <span className="in-ob-kind">
                  {o.kind === "idea" ? "Optional idea" : "Observation"}
                </span>
                <p>{o.text}</p>
                {o.fact ? <small>{o.fact}</small> : null}
                <button
                  type="button"
                  className="in-ask"
                  onClick={() => onAsk(`Tell me more about this: "${o.text}"`)}
                >
                  <MessageCircle size={14} aria-hidden /> Ask about this
                </button>
              </article>
            );
          })}
        </div>
      )}
      <p className="in-fine">
        Swipe or use the arrows. Ideas are optional, and the choice is always yours.
      </p>
    </section>
  );
}

export function RecurringCard({ items, onAsk }: { items: RecurringItem[]; onAsk: Ask }) {
  return (
    <section className="in-card in-recurring in-rise" style={{ "--i": 4 } as CSSProperties}>
      <div className="in-card-head">
        <h3>
          <Repeat size={16} color="#27B59A" aria-hidden /> Possible recurring payments
        </h3>
      </div>
      {items.length === 0 ? (
        <p className="in-empty">No payments look recurring in this data.</p>
      ) : (
        <ul className="in-list">
          {items.map((r, i) => (
            <li
              key={r.merchant}
              className="in-item in-item-teal"
              style={{ "--i": i } as CSSProperties}
            >
              <div className="in-item-top">
                <b>{r.merchant}</b>
                <span>{inr(r.amount)}</span>
              </div>
              <p>
                Looks {r.frequency}
                {r.last ? ` · last seen ${longDate(r.last)}` : ""}. Whether to keep it is up to you.
              </p>
              <button
                type="button"
                className="in-ask"
                onClick={() =>
                  onAsk(`Tell me about my possible recurring payment to ${r.merchant}.`)
                }
              >
                <MessageCircle size={14} aria-hidden /> Ask about this
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReviewCard({ items, onAsk }: { items: ReviewItem[]; onAsk: Ask }) {
  return (
    <section className="in-card in-review in-rise" style={{ "--i": 4 } as CSSProperties}>
      <div className="in-card-head">
        <h3>
          <Eye size={16} color="#F5A524" aria-hidden /> Worth a quick look
        </h3>
      </div>
      {items.length === 0 ? (
        <p className="in-empty">
          Nothing stands out. No transaction is unusually large compared with the rest.
        </p>
      ) : (
        <ul className="in-list">
          {items.map((r, i) => (
            <li
              key={`${r.merchant}-${r.date}-${i}`}
              className="in-item in-item-amber"
              style={{ "--i": i } as CSSProperties}
            >
              <div className="in-item-top">
                <b>{r.merchant}</b>
                <span>{inr(r.amount)}</span>
              </div>
              <p>
                {longDate(r.date)} · {r.category}.{" "}
                {r.typical > 0
                  ? `This is larger than your typical ${r.category} purchase (about ${inr(r.typical)}). `
                  : "This is larger than your typical spending. "}
                It may be perfectly fine. It's just worth a look.
              </p>
              <button
                type="button"
                className="in-ask"
                onClick={() =>
                  onAsk(`Tell me about my ${inr(r.amount)} payment to ${r.merchant} on ${r.date}.`)
                }
              >
                <MessageCircle size={14} aria-hidden /> Ask about this
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PersonaCard({ persona }: { persona: Persona | null }) {
  return (
    <section className="in-card in-persona in-rise" style={{ "--i": 2 } as CSSProperties}>
      <h3>
        <Sparkles size={16} color="#E8E21A" aria-hidden /> Spending personality
      </h3>
      {persona ? (
        <>
          <span className="in-persona-label">{persona.label}</span>
          <p>{persona.basis}</p>
          <p className="in-fine">A light-hearted label based only on your uploaded data.</p>
        </>
      ) : (
        <p className="in-empty" style={{ marginTop: 12 }}>
          Your personality badge appears once there is spending to read.
        </p>
      )}
    </section>
  );
}

export function LimitsCard({ items }: { items: string[] }) {
  return (
    <section className="in-card in-rise" style={{ "--i": 3 } as CSSProperties}>
      <h3>
        <Eye size={16} color="#8B95A1" aria-hidden /> What we couldn't tell
      </h3>
      <ul className="in-plain">
        {items.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </section>
  );
}

export function FactsCard({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <details className="in-card in-details in-rise" style={{ "--i": 3 } as CSSProperties}>
      <summary>
        <TrendingUp size={16} color="#27B59A" aria-hidden /> Facts from your data
      </summary>
      <ul className="in-plain">
        {items.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
    </details>
  );
}

export function PrivacyCard() {
  return (
    <details className="in-card in-details in-rise" style={{ "--i": 4 } as CSSProperties}>
      <summary>
        <ShieldCheck size={16} color="#27B59A" aria-hidden /> Only summaries are shared with AI
      </summary>
      <p>
        Raw bank descriptions, balances, account numbers and reference numbers are not stored or
        sent. The AI receives totals, categories and merchant names only, and its answers are
        optional guidance.
      </p>
    </details>
  );
}
