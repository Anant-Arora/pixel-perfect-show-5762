import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent, PointerEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { createNudge } from "@/lib/api";
import "@/components/cashronicle/nudge/nudge.css";
import { useAnimatedNumber } from "@/components/cashronicle/nudge/use-animated-number";
import {
  CheckPanel,
  LoadingPanel,
  ResultPanel,
  normalizeNudge,
  type NudgeView,
} from "@/components/cashronicle/nudge/nudge-panels";

const STATUS = [
  "Reading your summary",
  "Checking this merchant",
  "Writing your nudge",
];

function parseAmount(text: string): number {
  const n = parseFloat(text.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function runNudge(input: {
  merchant: string;
  item: string;
  amount: number;
  category: string;
}): Promise<unknown> {
  return createNudge({
    merchant: input.merchant,
    item: input.item,
    amount: input.amount,
    category: input.category || null,
  });
}

export function NudgeApiPage() {
  const [merchant, setMerchant] = useState("");
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NudgeView | null>(null);
  const [step, setStep] = useState(0);
  const [
    ripple,
    setRipple,
  ] = useState<{ x: number; y: number; k: number } | null>(null);

  const amountValue = parseAmount(amount);
  const shownAmount = useAnimatedNumber(amountValue);
  const ready =
    merchant.trim().length > 0 &&
    item.trim().length > 0 &&
    amountValue > 0 &&
    !loading;

  useEffect(() => {
    if (!loading) {
      setStep(0);
      return;
    }

    const id = window.setInterval(
      () => setStep((s) => (s + 1) % STATUS.length),
      1600,
    );

    return () => window.clearInterval(id);
  }, [loading]);

  function onPress(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();

    setRipple({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      k: Date.now(),
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();

    if (!ready) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const raw = await runNudge({
        merchant: merchant.trim(),
        item: item.trim(),
        amount: amountValue,
        category: category.trim(),
      });

      setResult(normalizeNudge(raw));
    } catch (nudgeError) {
      setError(
        nudgeError instanceof Error
          ? nudgeError.message
          : "We couldn't get a nudge right now. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setResult(null);
    setError(null);
    setMerchant("");
    setItem("");
    setAmount("");
    setCategory("");
  }

  return (
    <main className="cr-content nd-wide">
      <div className="nd-root">
        <div className="nd-glow" aria-hidden />

        <div className="nd-layout">
          <form
            className="nd-card nd-rise"
            style={{ "--i": 0 } as CSSProperties}
            onSubmit={(event) => void onSubmit(event)}
          >
            <h2>Purchase Nudge</h2>

            <p className="nd-sub">
              Optional guidance before a purchase, based on your uploaded
              summary (not a guarantee).
            </p>

            <div className="nd-field">
              <label htmlFor="nd-merchant">Merchant</label>
              <input
                id="nd-merchant"
                className="nd-input"
                value={merchant}
                placeholder="e.g. Myntra"
                autoComplete="off"
                onChange={(event) => setMerchant(event.target.value)}
              />
            </div>

            <div className="nd-field">
              <label htmlFor="nd-item">
                Item <small>(optional)</small>
              </label>
              <input
                id="nd-item"
                className="nd-input"
                value={item}
                placeholder="e.g. Sweatshirt"
                autoComplete="off"
                onChange={(event) => setItem(event.target.value)}
              />
            </div>

            <div className="nd-field">
              <label htmlFor="nd-amount">Amount (₹)</label>
              <input
                id="nd-amount"
                className="nd-input"
                value={amount}
                placeholder="e.g. 1800"
                inputMode="decimal"
                autoComplete="off"
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>

            <div className="nd-field">
              <label htmlFor="nd-category">
                Category <small>(optional)</small>
              </label>
              <input
                id="nd-category"
                className="nd-input"
                value={category}
                placeholder="e.g. Shopping"
                autoComplete="off"
                onChange={(event) => setCategory(event.target.value)}
              />
            </div>

            {error ? (
              <p className="nd-error" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="nd-btn"
              disabled={!ready}
              aria-busy={loading}
              onPointerDown={onPress}
            >
              {ripple ? (
                <span
                  key={ripple.k}
                  className="nd-ripple"
                  style={{ left: ripple.x, top: ripple.y }}
                />
              ) : null}

              {loading ? (
                <>
                  <LoaderCircle
                    size={16}
                    className="inline animate-spin"
                    aria-hidden
                  />
                  Checking…
                </>
              ) : (
                "Get Nudge"
              )}
            </button>
          </form>

          <section
            className="nd-card nd-panel nd-rise"
            style={{ "--i": 1 } as CSSProperties}
            aria-live="polite"
          >
            {loading ? (
              <LoadingPanel
                key="loading"
                text={STATUS[step] ?? STATUS[0]!}
              />
            ) : result ? (
              <ResultPanel key="result" result={result} onReset={reset} />
            ) : (
              <CheckPanel
                key="check"
                merchant={merchant}
                item={item}
                amount={shownAmount}
              />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}