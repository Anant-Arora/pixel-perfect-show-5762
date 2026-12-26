import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Eye, Heart, PiggyBank, Repeat, Scissors, Wallet } from "lucide-react";
import { GOALS } from "./st-data";

// ---- Edit these to your own words ----
const ABOUT = {
  app: "Cashronicle Insight",
  version: "Prototype v0.1",
  blurb:
    "Cashronicle Insight turns a bank statement into a calm view of your spending, with optional nudges and answers based only on your own data.",
  developers: [{ name: "Anant Arora", role: "Developer · University minor project" }],
  note: "I built this to explore how a gentle, privacy-minded nudge can help people think about spending without feeling judged. Thank you for trying it. The choices always stay yours.",
};

export function ProfileHeader(props: {
  name: string;
  email: string;
  since: string;
  demo: boolean;
}) {
  const { name, email, since, demo } = props;
  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((p) => p.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";
  return (
    <div className="st-profile">
      <span className="st-avatar" aria-hidden>
        {initials}
      </span>
      <div>
        <h3>{name.trim() || "Your profile"}</h3>
        <p>{demo ? "Demo profile · no account email" : email}</p>
        {since && !demo ? <p>Member since {since}</p> : null}
      </div>
    </div>
  );
}

const GOAL_ICONS = { 0: Eye, 1: Scissors, 2: Repeat, 3: Wallet, 4: PiggyBank } as const;

export function GoalCards({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="st-goals" role="radiogroup" aria-label="Main goal">
      {GOALS.map((g, i) => {
        const Icon = GOAL_ICONS[i as 0 | 1 | 2 | 3 | 4];
        return (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={value === g.id}
            className="st-goal"
            onClick={() => onChange(g.id)}
          >
            <span className="st-goal-ico">
              <Icon size={18} aria-hidden />
            </span>
            <b>{g.title}</b>
            <span>{g.text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { id: T; title: string; text: string }[];
  onChange: (v: T) => void;
}) {
  const { label, value, options, onChange } = props;
  return (
    <div className="st-goals" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className="st-goal"
          onClick={() => onChange(o.id)}
        >
          <b>{o.title}</b>
          <span>{o.text}</span>
        </button>
      ))}
    </div>
  );
}

export function BudgetRing({ pct }: { pct: number }) {
  const over = pct > 100;
  return (
    <div className="st-ring">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${pct} percent of the monthly budget used`}
      >
        <circle cx="50" cy="50" r="42" fill="none" stroke="#232A33" strokeWidth="10" />
        <circle
          className="st-ring-fill"
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={over ? "#F5A524" : "#E8E21A"}
          strokeWidth="10"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.min(100, pct)} 100`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="st-ring-label">
        <b>{pct}%</b>
        <span>of budget</span>
      </div>
    </div>
  );
}

export function ConfirmDialog(props: {
  title: string;
  body: ReactNode;
  word: string;
  action: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { title, body, word, action, busy, error, onCancel, onConfirm } = props;
  const [typed, setTyped] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  const ready = typed.trim().toUpperCase() === word && !busy;

  return (
    <>
      <div
        className="st-overlay"
        onClick={() => {
          if (!busy) onCancel();
        }}
        aria-hidden
      />
      <div className="st-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <p>{body}</p>
        <div className="st-field">
          <label htmlFor="st-confirm">Type {word} to confirm</label>
          <input
            id="st-confirm"
            className="st-input"
            value={typed}
            autoComplete="off"
            autoFocus
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        {error ? (
          <p className="st-msg st-msg-err" role="alert">
            {error}
          </p>
        ) : null}
        <div className="st-actions">
          <button type="button" className="st-ghost st-amber" disabled={!ready} onClick={onConfirm}>
            {busy ? "Deleting…" : action}
          </button>
          <button type="button" className="st-ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}

export function AboutCard() {
  return (
    <section className="st-card st-about st-rise" style={{ "--i": 0 } as CSSProperties}>
      <h3>
        <Heart size={16} color="#E8E21A" aria-hidden /> About {ABOUT.app}
      </h3>
      <p className="st-sub">{ABOUT.version}</p>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: "#C9D2DA" }}>{ABOUT.blurb}</p>
      <h4>The developers</h4>
      {ABOUT.developers.map((d) => (
        <div key={d.name} className="st-dev">
          <span
            className="st-avatar"
            style={{ width: 40, height: 40, fontSize: 15, boxShadow: "none" }}
            aria-hidden
          >
            {d.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <b>{d.name}</b>
            <span>{d.role}</span>
          </div>
        </div>
      ))}
      <h4>A personal note</h4>
      <p className="st-note">{ABOUT.note}</p>
      <p className="st-fine">Prototype using demo data. Not financial advice.</p>
    </section>
  );
}
