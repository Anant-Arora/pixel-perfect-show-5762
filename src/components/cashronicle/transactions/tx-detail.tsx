import { useEffect } from "react";
import { MessageCircle, ShoppingBag, X } from "lucide-react";
import type { Txn } from "./tx-data";
import { avatarColor, initial, inr, longDate } from "./tx-utils";

export function DetailPanel(props: {
  txn: Txn;
  onClose: () => void;
  onAsk: (txn: Txn) => void;
  onNudge: () => void;
}) {
  const { txn, onClose, onAsk, onNudge } = props;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const income = txn.direction === "credit";

  return (
    <>
      <div className="tx-overlay" onClick={onClose} aria-hidden />
      <aside className="tx-detail" role="dialog" aria-modal="true" aria-label="Transaction details">
        <div className="tx-detail-top">
          <span>Transaction</span>
          <button type="button" className="tx-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </div>

        <div className="tx-hero">
          <span className="tx-avatar" style={{ background: avatarColor(txn.merchant) }}>
            {initial(txn.merchant)}
          </span>
          <div>
            <h3>{txn.merchant}</h3>
            <p className={`tx-hero-amount ${income ? "tx-amount-in" : ""}`}>
              {income ? "+" : "-"}
              {inr(txn.amount)}
            </p>
          </div>
        </div>

        <dl className="tx-facts">
          <div>
            <dt>Date</dt>
            <dd>{longDate(txn.date)}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{txn.category}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{txn.type}</dd>
          </div>
          <div>
            <dt>Direction</dt>
            <dd>{income ? "Money received" : "Money spent"}</dd>
          </div>
        </dl>

        {txn.recurring || txn.unusual ? (
          <div className="tx-explain">
            {txn.recurring ? (
              <p className="tx-ex-rec">
                <b>Possible recurring payment.</b> A similar amount from this merchant appeared on a
                regular schedule. The system can't tell whether you want to keep it, so that choice
                is yours.
              </p>
            ) : null}
            {txn.unusual ? (
              <p className="tx-ex-rev">
                <b>Review candidate.</b> This amount is larger than your typical spending in this
                category. Nothing suggests a problem. It is simply worth a look.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="tx-actions">
          <button type="button" className="tx-btn" onClick={() => onAsk(txn)}>
            <MessageCircle size={16} aria-hidden /> Ask Cashronicle about this
          </button>
          <button type="button" className="tx-ghost" onClick={onNudge}>
            <ShoppingBag size={16} aria-hidden /> Check a similar purchase
          </button>
          <p className="tx-fine">Based on your uploaded statement. Not financial advice.</p>
        </div>
      </aside>
    </>
  );
}
