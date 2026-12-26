import type { CSSProperties } from "react";
import {
  Check,
  Clock,
  History,
  Pause,
  PieChart,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import type { Verdict, NudgeView } from "./normalize";
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

const CHECKS = [
  {
    icon: History,
    title: "Merchant history",
    text: "How often you bought from this merchant in your uploaded statement.",
  },
  {
    icon: PieChart,
    title: "Category spending",
    text: "How much of this month's spending already went to this category.",
  },
  {
    icon: Wallet,
    title: "Budget left",
    text: "What remains of your monthly budget, if you have set one.",
  },
];

export function CheckPanel(props: { merchant: string; item: string; amount: number }) {
  const { merchant, item, amount } = props;
  const summary = [merchant.trim(), item.trim()].filter(Boolean).join(" · ");
  return (
    <div className="nd-panel-in">
      <h2>What we'll check</h2>
      <div className="nd-live" aria-live="polite">
        <span className="nd-live-amount">{inr(amount)}</span>
        <span className="nd-live-text">
          {summary || "Your purchase will appear here as you type"}
        </span>
      </div>
      <ul className="nd-checks">
        {CHECKS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="nd-check nd-rise" style={{ "--i": i + 1 } as CSSProperties}>
            <span className="nd-check-ico">
              <Icon size={20} aria-hidden />
            </span>
            <div>
              <b>{title}</b>
              <span>{text}</span>
            </div>
          </li>
        ))}
      </ul>
      <span className="nd-privacy">
        <ShieldCheck size={14} aria-hidden /> Only summaries are shared with AI
      </span>
    </div>
  );
}

export function LoadingPanel({ text }: { text: string }) {
  return (
    <div className="nd-panel-in" role="status" aria-live="polite">
      <div className="nd-status">
        <span className="nd-status-dot" aria-hidden />
        <span key={text} className="nd-status-text">
          {text}…
        </span>
      </div>
      <div className="nd-skel" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </div>
      <p className="nd-disclaimer">Processing. These steps are illustrative, not live progress.</p>
    </div>
  );
}

const VERDICT_LABEL: Record<Verdict, string> = {
  go_ahead: "Go ahead",
  think_twice: "Think twice",
  skip: "Maybe skip",
  unknown: "Nudge",
};

function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict === "go_ahead") return <Check size={24} aria-hidden />;
  if (verdict === "skip") return <Pause size={24} aria-hidden />;
  return <Clock size={24} aria-hidden />;
}

export function ResultPanel({ result, onReset }: { result: NudgeView; onReset: () => void }) {
  const level =
    result.confidence === "high"
      ? 3
      : result.confidence === "medium"
        ? 2
        : result.confidence === "low"
          ? 1
          : 0;
  return (
    <div className="nd-panel-in">
      <div className={`nd-verdict nd-v-${result.verdict}`}>
        <span className="nd-verdict-ico">
          <VerdictIcon verdict={result.verdict} />
        </span>
        <div>
          <b>{VERDICT_LABEL[result.verdict]}</b>
          <span>Optional guidance. The choice is yours.</span>
        </div>
      </div>

      <p className="nd-message">
        {result.message || "We couldn't read a message from this response. Please try again."}
      </p>

      {result.evidence.length > 0 ? (
        <ul className="nd-evidence" aria-label="Why you are seeing this">
          {result.evidence.map((line, i) => (
            <li key={`${line}-${i}`} style={{ "--i": i } as CSSProperties}>
              <Check size={14} aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="nd-meta">
        {level > 0 ? (
          <span className="nd-meter" aria-label={`Confidence: ${result.confidence}`}>
            Confidence
            <span className="nd-meter-bars" aria-hidden>
              {[1, 2, 3].map((n) => (
                <i key={n} data-on={n <= level} />
              ))}
            </span>
            {result.confidence}
          </span>
        ) : (
          <span />
        )}
        {result.source ? (
          <span className="nd-source">
            {result.source === "gemini" ? "AI-written" : "Rule-based"}
          </span>
        ) : null}
      </div>

      <p className="nd-disclaimer">Based on your uploaded summary. Not financial advice.</p>

      <button type="button" className="nd-reset" onClick={onReset}>
        <RotateCcw size={16} aria-hidden /> Check another purchase
      </button>
    </div>
  );
}
