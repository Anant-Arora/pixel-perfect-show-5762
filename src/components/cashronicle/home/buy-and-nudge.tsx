import { useState } from "react";
import { Sparkles, ShieldCheck } from "lucide-react";
import { homeData } from "@/mock/home-data";
import { checkPurchase, type PurchaseCheck } from "@/services/purchase-check";

const LABEL = { go_ahead: "Go ahead", think_twice: "Think twice", skip: "Maybe skip" } as const;

export function BuyCard() {
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PurchaseCheck | null>(null);

  async function check() {
    const value = parseFloat(amount.replace(/,/g, ""));
    if (!merchant.trim() || !Number.isFinite(value) || value <= 0) {
      setError("Enter a merchant and an amount above zero.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      setResult(await checkPurchase(merchant.trim(), value));
    } catch {
      setError("We couldn't check this right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="hm-card hm-buy" id="hm-buy">
      <h2 className="hm-title">Should I buy this?</h2>
      <div className="hm-fields">
        <input
          className="hm-input"
          placeholder="Merchant"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
        />
        <input
          className="hm-input"
          placeholder="Amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <button
        className="hm-pill hm-pill-lime"
        style={{ width: "100%" }}
        onClick={check}
        disabled={loading}
      >
        {loading ? "Checking…" : "Check"}
      </button>
      {error ? (
        <p className="hm-result" style={{ color: "#F5A524" }}>
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="hm-result">
          <span className={`hm-verdict hm-v-${result.verdict}`}>{LABEL[result.verdict]}</span>
          <div>{result.message}</div>
        </div>
      ) : (
        <p className="hm-muted" style={{ marginTop: 10 }}>
          Based on your uploaded transactions
        </p>
      )}
    </section>
  );
}

export function NudgeCard() {
  const [feedback, setFeedback] = useState("");
  return (
    <section className="hm-card hm-nudge">
      <span className="hm-privacy">
        <ShieldCheck size={12} /> Only summaries are shared with AI
      </span>
      <h2 className="hm-title">
        <Sparkles size={14} style={{ display: "inline", color: "#27B59A" }} /> Nudge of the day
      </h2>
      <p>{homeData.nudge}</p>
      {feedback ? (
        <p className="hm-muted">{feedback}</p>
      ) : (
        <div className="hm-row">
          <button className="hm-pill" onClick={() => setFeedback("Feedback recorded.")}>
            Helpful
          </button>
          <button
            className="hm-pill"
            onClick={() => setFeedback("We will keep this available for later review.")}
          >
            Later
          </button>
          <button className="hm-pill" onClick={() => (window.location.href = "/ask")}>
            Tell me more
          </button>
        </div>
      )}
    </section>
  );
}
