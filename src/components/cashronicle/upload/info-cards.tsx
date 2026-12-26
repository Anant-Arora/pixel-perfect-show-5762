import type { CSSProperties } from "react";
import { ChevronDown, FileText, History, Lightbulb, ShieldCheck, UploadCloud } from "lucide-react";

export interface RecentUpload {
  name: string;
  when: string;
}

const STEPS = [
  {
    icon: UploadCloud,
    title: "Upload your CSV",
    text: "Choose a bank statement file. Drag it in or click to browse.",
  },
  {
    icon: ShieldCheck,
    title: "We clean it",
    text: "The server tidies dates, amounts and merchants. Raw descriptions are not kept.",
  },
  {
    icon: Lightbulb,
    title: "You get insights",
    text: "Optional nudges and answers, based on your own spending summary.",
  },
];

export function HowItWorksCard() {
  return (
    <section className="up-card up-how up-rise" style={{ "--i": 2 } as CSSProperties}>
      <h3>How it works</h3>
      <ol className="up-steps">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="up-step up-rise" style={{ "--i": i + 3 } as CSSProperties}>
            <span className="up-step-icon">
              <Icon size={20} aria-hidden />
            </span>
            <div>
              <b>{title}</b>
              <span>{text}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TipsCard() {
  return (
    <details className="up-card up-tips up-rise" style={{ "--i": 3 } as CSSProperties} open>
      <summary>
        <Lightbulb size={18} color="#E8E21A" aria-hidden />
        Tips for your statement
        <ChevronDown size={18} className="up-chev" aria-hidden />
      </summary>
      <div className="up-tips-body">
        <ol>
          <li>Log in to ICICI Bank internet banking or the iMobile app.</li>
          <li>Open the account statement or transactions section.</li>
          <li>Choose your account and a date range.</li>
          <li>
            Pick CSV if it is offered. If only Excel is offered, open the file and use Save As, then
            choose CSV.
          </li>
          <li>Upload the saved file here.</li>
        </ol>
        <p className="up-note">
          Best results come from one to three months. With two or more months, month-to-month
          comparisons become possible; one month gives a snapshot only.
        </p>
        <p style={{ margin: 0 }}>
          Menu names can differ between app versions, so look for words like Statement, Transactions
          or Download. Currently tested with ICICI Bank statements only.
        </p>
      </div>
    </details>
  );
}

export function RecentUploadsCard({ items }: { items: RecentUpload[] }) {
  return (
    <section className="up-card up-recent up-rise" style={{ "--i": 4 } as CSSProperties}>
      <h3>
        <History size={18} color="#27B59A" aria-hidden /> Recent uploads
      </h3>
      {items.length === 0 ? (
        <p className="up-empty">
          Nothing uploaded yet. Statements you upload during this visit will appear here.
        </p>
      ) : (
        <ul className="up-recent-list">
          {items.map((item, i) => (
            <li key={`${item.name}-${i}`}>
              <span className="up-recent-ico">
                <FileText size={18} aria-hidden />
              </span>
              <span className="up-recent-text">
                <b>{item.name}</b>
                <span>{item.when}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
