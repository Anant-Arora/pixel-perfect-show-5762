import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
export function Card({
  title,
  action,
  children,
  wide = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={"panel" + (wide ? " wide" : "")}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
export function Wait() {
  return (
    <div className="panel wide pulse" role="status">
      Loading ledger…
    </div>
  );
}
export function Retry({ retry, error }: { retry: () => void; error: unknown }) {
  return (
    <div role="alert" className="panel wide">
      <p>{error instanceof Error ? error.message : "Unable to load financial data."}</p>
      <button onClick={retry}>
        <RefreshCw />
        Retry
      </button>
    </div>
  );
}
export function More({ onClick, label = "View all" }: { onClick: () => void; label?: string }) {
  return (
    <button className="quiet" onClick={onClick}>
      {label}
      <ArrowRight />
    </button>
  );
}
export function Pager({
  page,
  set,
  more,
}: {
  page: number;
  set: (i: number) => void;
  more: boolean;
}) {
  return (
    <div className="line">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      Page {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  );
}
