import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Check,
  Copy,
  Database,
  Eye,
  Info,
  Lightbulb,
  MessageSquare,
  Plus,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import type { Answer, Conversation, Fb } from "./ak-data";

const reduced = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function Orb({ small = false, thinking = false }: { small?: boolean; thinking?: boolean }) {
  return (
    <span
      className={small ? "ak-orb ak-orb-sm" : "ak-orb"}
      data-state={thinking ? "thinking" : "idle"}
      aria-hidden
    />
  );
}

const revealMs = (text: string) => Math.round(text.split(/(\s+)/).length * 7.5 + 150);

// A cosmetic reveal. The full answer has already arrived; screen readers get the whole text at once.
export function Reveal({ text, animate }: { text: string; animate: boolean }) {
  const tokens = useMemo(() => text.split(/(\s+)/), [text]);
  const instant = !animate || reduced();
  const [shown, setShown] = useState(instant ? tokens.length : 0);

  useEffect(() => {
    if (instant) {
      setShown(tokens.length);
      return;
    }
    setShown(0);
    const id = window.setInterval(() => {
      setShown((n) => {
        if (n >= tokens.length) {
          window.clearInterval(id);
          return n;
        }
        return Math.min(tokens.length, n + 4);
      });
    }, 30);
    return () => window.clearInterval(id);
  }, [instant, tokens]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {tokens.slice(0, shown).join("")}
        {shown < tokens.length ? <i className="ak-caret" /> : null}
      </span>
    </>
  );
}

function Card(props: {
  icon: ReactNode;
  title: string;
  tone: string;
  note?: string;
  style: CSSProperties;
  children: ReactNode;
}) {
  return (
    <section className={`ak-card ${props.tone} ak-pop`} style={props.style}>
      <h4>
        {props.icon}
        {props.title}
      </h4>
      {props.children}
      {props.note ? <small>{props.note}</small> : null}
    </section>
  );
}

export function AnswerBody({ answer, animate }: { answer: Answer; animate: boolean }) {
  const base = animate && !reduced() ? revealMs(answer.answer) : 0;
  const style = (i: number) => ({ "--d": `${base + (animate ? i * 120 : 0)}ms` }) as CSSProperties;
  let i = 0;

  return (
    <>
      {answer.demo ? <span className="ak-demo-tag">Demo answer from sample data</span> : null}
      {answer.answer ? (
        <p className="ak-body">
          <Reveal text={answer.answer} animate={animate} />
        </p>
      ) : null}

      {answer.clarification ? (
        <div className="ak-clarify ak-pop" style={style(i++)}>
          <b>A quick question</b>
          <span>{answer.clarification}</span>
        </div>
      ) : null}

      {answer.facts.length > 0 ? (
        <Card
          icon={<Database size={14} aria-hidden />}
          title="From your data"
          tone="ak-card-data"
          style={style(i++)}
        >
          <ul>
            {answer.facts.map((f, n) => (
              <li key={n}>
                <Check size={14} aria-hidden />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {answer.reading ? (
        <Card
          icon={<Eye size={14} aria-hidden />}
          title="Our reading"
          tone="ak-card-read"
          note="An interpretation of the facts. It may not fit your situation."
          style={style(i++)}
        >
          <p>{answer.reading}</p>
        </Card>
      ) : null}

      {answer.perspective ? (
        <Card
          icon={<Lightbulb size={14} aria-hidden />}
          title="General perspective"
          tone="ak-card-gen"
          note="General information, not specific to your data."
          style={style(i++)}
        >
          <p>{answer.perspective}</p>
        </Card>
      ) : null}

      {answer.safety ? (
        <div className="ak-safety ak-pop" style={style(i++)} role="note">
          <Info size={16} aria-hidden />
          <span>{answer.safety}</span>
        </div>
      ) : null}
    </>
  );
}

export function Tools(props: {
  copied: boolean;
  fb: Fb | undefined;
  onCopy: () => void;
  onFb: (value: Fb) => void;
}) {
  const { copied, fb, onCopy, onFb } = props;
  return (
    <div className="ak-tools">
      <button type="button" className="ak-tool" onClick={onCopy}>
        {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
      <button
        type="button"
        className="ak-tool"
        aria-pressed={fb === "helpful"}
        onClick={() => onFb("helpful")}
      >
        <ThumbsUp size={14} aria-hidden /> Helpful
      </button>
      <button
        type="button"
        className="ak-tool"
        aria-pressed={fb === "not_relevant"}
        onClick={() => onFb("not_relevant")}
      >
        <ThumbsDown size={14} aria-hidden /> Not relevant
      </button>
      {fb ? <span className="ak-noted">Noted on this device</span> : null}
    </div>
  );
}

export function Typing({ text }: { text: string }) {
  return (
    <div className="ak-msg ak-msg-ai" role="status" aria-live="polite">
      <Orb small thinking />
      <div className="ak-col">
        <div className="ak-bubble ak-typing">
          <span className="ak-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span key={text} className="ak-typing-text">
            {text}…
          </span>
        </div>
        <p className="ak-fine-inline">
          Processing. These steps are illustrative, not live progress.
        </p>
      </div>
    </div>
  );
}

import { dayLabel, timeLabel } from "./labels";
export function HistoryPanel(props: {
  open: boolean;
  demo: boolean;
  status: "loading" | "ready" | "error";
  items: Conversation[];
  activeId: string | null;
  onPick: (c: Conversation) => void;
  onClose: () => void;
  onNew: () => void;
}) {
  const { open, demo, status, items, activeId, onPick, onClose, onNew } = props;

  const groups: { label: string; rows: Conversation[] }[] = [];
  for (const c of items) {
    const label = dayLabel(c.at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.rows.push(c);
    else groups.push({ label, rows: [c] });
  }

  return (
    <>
      {open ? <div className="ak-overlay" onClick={onClose} aria-hidden /> : null}
      <aside className="ak-history" data-open={open} aria-label="Chat history">
        <div className="ak-hist-head">
          <h3>History</h3>
          <button type="button" className="ak-close" onClick={onClose} aria-label="Close history">
            <X size={16} />
          </button>
        </div>
        <button type="button" className="ak-newbtn" onClick={onNew}>
          <Plus size={16} aria-hidden /> New chat
        </button>

        {demo ? (
          <p className="ak-hist-note">
            Sign in with a real account and your conversations are saved here.
          </p>
        ) : status === "loading" ? (
          <div className="ak-hist-skel" aria-label="Loading history">
            <i />
            <i />
            <i />
          </div>
        ) : status === "error" ? (
          <p className="ak-hist-note">History isn't available right now. Your chat still works.</p>
        ) : items.length === 0 ? (
          <p className="ak-hist-note">
            <MessageSquare size={14} aria-hidden style={{ verticalAlign: "-2px" }} /> Your past
            conversations will appear here.
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.label}>
              <p className="ak-hist-group">{g.label}</p>
              <ul className="ak-hist-list">
                {g.rows.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="ak-hist-item"
                      aria-current={activeId === c.id}
                      onClick={() => onPick(c)}
                    >
                      <b>{c.title}</b>
                      <span>
                        {timeLabel(c.at)} · {c.messages.length}{" "}
                        {c.messages.length === 1 ? "message" : "messages"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </aside>
    </>
  );
}
