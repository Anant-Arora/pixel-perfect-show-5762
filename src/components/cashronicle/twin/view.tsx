import { Planner } from "../planning/view";
import { ForecastPanel } from "../forecast/view";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Landmark, Plus, History, ShieldCheck } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { day, iso, money, params, type Prefs } from "../ledger/model";
import { Card, Retry, Wait } from "../ledger/parts";
import { Editor } from "./editor";
import { ratio, validate, type TwinState, type Format, type Holding } from "./model";
import "./twin.css";

function Timeline({ s, fmt }: { s: TwinState; fmt: Format }) {
  const [index, select] = useState(s.history.length - 1);
  const [series, setSeries] = useState<"liquidity" | "net_worth">("liquidity");
  const points = s.history;
  const focus = points[index]!;
  const known = points.flatMap((p) => (p[series] == null ? [] : [p[series]]));
  const lo = Math.min(...known),
    hi = Math.max(...known);
  const x = (i: number) => (points.length === 1 ? 300 : (i * 600) / (points.length - 1));
  const y = (n: number) => (hi === lo ? 75 : 140 - (125 * (n - lo)) / (hi - lo));
  const path = points
    .map((p, i) =>
      p[series] === null
        ? ""
        : (points[i - 1]?.[series] == null ? "M" : "L") + x(i) + "," + y(p[series]),
    )
    .join(" ");
  const current = focus[series];
  return (
    <Card
      title="Time machine"
      action={
        <select
          aria-label="History series"
          value={series}
          onChange={(e) => setSeries(e.target.value as typeof series)}
        >
          <option value="liquidity">Available liquidity</option>
          <option value="net_worth">Net worth</option>
        </select>
      }
    >
      <div className="tw-line">
        <strong>{fmt(current)}</strong>
        <time>{focus.day}</time>
      </div>
      {known.length ? (
        <svg
          viewBox="-6 0 612 158"
          className="tw-plot"
          aria-label="Historical closes. Use the date slider for exact values."
          role="img"
          onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            select(
              Math.max(
                0,
                Math.min(
                  points.length - 1,
                  Math.round(((e.clientX - b.left) / b.width) * (points.length - 1)),
                ),
              ),
            );
          }}
        >
          {[15, 56, 98, 140].map((h) => (
            <line
              key={h}
              x1={0}
              x2={600}
              y1={h}
              y2={h}
              stroke="var(--line)"
              strokeDasharray="4 5"
            />
          ))}
          <path d={path} stroke="var(--teal)" strokeWidth="3" fill="none" strokeLinejoin="round" />
          <line
            x1={x(index)}
            x2={x(index)}
            y1="5"
            y2="151"
            stroke="var(--soft)"
            strokeDasharray="3 4"
          />
          {current != null && (
            <circle
              cx={x(index)}
              cy={y(current)}
              r={6}
              fill="var(--teal)"
              stroke="var(--panel)"
              strokeWidth={2}
            />
          )}
        </svg>
      ) : (
        <p className="tw-empty">
          No known values for this series. Check balance anchors, inventory and valuation dates.
        </p>
      )}
      <input
        className="tw-range"
        aria-label="Inspect daily close"
        type="range"
        min={0}
        max={points.length - 1}
        value={index}
        onChange={(e) => select(Number(e.target.value))}
      />
      <div className="tw-line">
        <small>{s.starts}</small>
        <small>{s.ends}</small>
      </div>
      <div aria-live="polite" className="tw-daily">
        {[
          ["Opening", focus.opening],
          ["Closing", focus.closing],
          ["Income", focus.income],
          ["Spent", focus.spending],
          ["Dues", focus.scheduled],
          ["External flow", focus.cash_flow],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{fmt(v as number | null)}</b>
          </div>
        ))}
      </div>
      <small>
        Minimum known liquidity {fmt(s.quality.minimum_liquidity)} · {focus.postings} postings on
        this date
      </small>
    </Card>
  );
}

function Evidence({ s, fmt }: { s: TwinState; fmt: Format }) {
  const [page, setPage] = useState(0);
  return (
    <Card title="Evidence & changes" wide>
      <details>
        <summary>Posted activity · {s.evidence.length}</summary>
        {s.evidence.slice(page * 20, page * 20 + 20).map((r) => (
          <div className="tw-line" key={r.id}>
            <span>
              {r.txn_date} · {r.merchant}
              <small>
                {r.category} · {r.transaction_type} · {r.id.slice(0, 8)}
              </small>
            </span>
            <b>{fmt(r.minor * (r.direction === "debit" ? -1 : 1))}</b>
          </div>
        ))}
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          Previous
        </button>{" "}
        <button disabled={(page + 1) * 20 >= s.evidence.length} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </details>
      <details>
        <summary>Register history · {s.events.length}</summary>
        {s.events.map((e) => (
          <p key={e.id}>
            #{e.id} · {e.effective} · {e.data.label} ·{" "}
            {e.data.archived ? "Archived" : e.kind === "scope" ? "Confirmed" : fmt(e.data.minor)}
            <small>Recorded {e.recorded}</small>
          </p>
        ))}
      </details>
      <details>
        <summary>Ledger corrections · {s.corrections.length}</summary>
        {s.corrections.map((e) => (
          <p key={e.id}>
            {e.transaction.slice(0, 8)} · {e.before.category} → {e.after.category} · revision{" "}
            {e.revision}
          </p>
        ))}
      </details>
      <details>
        <summary>Coverage & sources · {s.imports.length} imports</summary>
        <p>
          {s.quality.excluded_rows} excluded source rows across referenced imports, including{" "}
          {s.quality.duplicate_candidates ?? 0} duplicate or review rows. Check import history for
          rejected and overlapping records.
        </p>
        {[...s.quality.missing, ...(s.quality.anchor_gaps ?? [])].map(([a, b, c]) => (
          <p key={a! + b}>
            {a?.slice(0, 8)} · missing {b} – {c}
          </p>
        ))}
        {s.imports.map((i) => (
          <p key={i.id}>
            {i.starts} – {i.ends} · {i.id.slice(0, 8)} · revision {i.revision}
          </p>
        ))}
      </details>
    </Card>
  );
}

function Report({
  s,
  p,
  open,
  saved,
  locked,
}: {
  s: TwinState;
  p: Prefs;
  open: (n: string) => void;
  saved: () => Promise<void>;
  locked: boolean;
}) {
  const [edit, setEdit] = useState<Partial<Holding>>();
  const fmt = money(
    {
      id: s.owner,
      label: "",
      zone: "UTC",
      currency: s.currency,
      scale: s.scale,
      revision: s.revision,
    },
    p,
  );
  const last = s.history.at(-1)!;
  const retired = Array.from(new Map(s.events.map((e) => [e.entity, e])).values()).filter(
    (e) => e.kind !== "scope" && e.data.archived,
  );
  const confirm = s.events.filter((e) => e.kind === "scope").at(-1);
  const show = (item: Partial<Holding>) => {
    setEdit(item);
    setTimeout(() => document.querySelector(".tw-edit")?.scrollIntoView({ block: "center" }), 0);
  };
  return (
    <>
      {!s.positions.length && !s.evidence.length && (
        <p role="status">
          No balances or transactions recorded for this selection. Zero recorded activity does not
          establish complete history.
        </p>
      )}
      <div className="tw-banner">
        <div>
          <small>
            NET WORTH · {s.currency} · {s.ends}
          </small>
          <strong>{fmt(last.net_worth)}</strong>
          <span>
            {s.quality.scope_confirmed
              ? last.net_worth === null
                ? "Check missing balances or valuations"
                : "Registered assets less outstanding debt"
              : "Confirm the inventory to calculate net worth"}
          </span>
        </div>
        <div className="tw-sub">
          {[
            ["Assets", last.assets],
            ["Liabilities", last.debt],
            ["Available", last.liquidity],
            ["Reserved", last.reserved],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{fmt(v as number | null)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="tw-line">
        <small>
          {s.version} · revision {s.revision} · {locked ? "As known" : "Updated"}{" "}
          {s.known.slice(0, 19).replace("T", " ")} UTC
        </small>
        {!locked && (
          <button className="accent" onClick={() => show({})}>
            <Plus />
            Add record
          </button>
        )}
      </div>
      {edit && !locked && (
        <Editor
          key={edit.entity ?? edit.kind ?? "new"}
          s={s}
          item={edit}
          saved={saved}
          close={() => setEdit(undefined)}
        />
      )}
      {!locked &&
        !p.hidden &&
        s.positions
          .filter((v) => v.kind === "account")
          .map((v) => (
            <div key={v.entity}>
              <h3>{v.label}</h3>
              <Planner owner={s.owner} account={v.entity} revision={s.revision} fmt={fmt} />
            </div>
          ))}
      <div className="tw-grid">
        <Timeline s={s} fmt={fmt} />
        {!locked &&
          s.positions
            .filter((v) => v.kind === "account")
            .map((v) => (
              <div key={v.entity}>
                <h3>{v.label}</h3>
                <ForecastPanel
                  owner={s.owner}
                  account={v.entity}
                  revision={s.ledger_revisions[v.entity]!}
                  twin={s.revision}
                  currency={s.currency}
                  end={s.ends}
                  budget={p.budgets[v.entity]}
                  fmt={fmt}
                  hidden={p.hidden}
                />
              </div>
            ))}
        <Card title="Wealth register" action={<Landmark size={19} />}>
          {!locked &&
            retired.map((e) => (
              <button
                key={e.entity}
                onClick={() =>
                  show({
                    kind: e.kind,
                    entity: e.entity,
                    label: e.data.label,
                    class_name: e.data.class_name,
                  })
                }
              >
                Restore {e.data.label}
              </button>
            ))}
          {!s.positions.length && <p>Start with an account or enter a dated holding.</p>}
          {s.positions.map((h) => (
            <div className="tw-line" key={h.entity}>
              <span>
                {h.label}
                <small>
                  {h.kind} · {h.class_name} · {h.effective ?? "No anchor"}{" "}
                  {h.age_days != null && h.kind !== "account" && h.kind !== "commitment"
                    ? " · " + h.age_days + "d"
                    : ""}
                </small>
              </span>
              <b>{fmt(h.minor)}</b>
              {!locked && (
                <button aria-label={"Update " + h.label} onClick={() => show(h)}>
                  <ArrowUpRight size={16} />
                </button>
              )}
            </div>
          ))}
          {!locked && (
            <div className="tw-actions">
              <button onClick={() => open("Accounts")}>Accounts</button>
              <button
                onClick={() =>
                  show({ kind: "scope", ...(confirm ? { entity: confirm.entity } : {}) })
                }
              >
                <ShieldCheck size={16} />
                {s.quality.scope_confirmed ? "Review inventory" : "Confirm inventory"}
              </button>
            </div>
          )}
          <small>
            Update a linked account to enter its opening balance. Only cash and ledger accounts
            count as liquid.
          </small>
        </Card>
        <Card title="Change between closes">
          <small>
            {s.starts} → {s.ends} · Last day minus first day
          </small>
          {Object.entries(s.changes).map(([key, value]) => (
            <div key={key} className="tw-line">
              <span>{key.replace("_", " ")}</span>
              <b>{fmt(value)}</b>
            </div>
          ))}
          <small>
            Net worth changes with assets less debt. Available liquidity changes with liquid funds
            less reserves. Income and spending compare the two days.
          </small>
        </Card>
        <Card title="Commitments & resilience">
          <small>
            Observed period · eligible savings {fmt(s.period.savings)} · external cash flow{" "}
            {fmt(s.period.external)}
          </small>
          <h3>Confirmed dates</h3>
          {!s.scheduled.length && <p>No confirmed dues in this window or the next 30 days.</p>}
          {s.scheduled.map((v, i) => (
            <div className="tw-line" key={i}>
              <span>
                {v.label} · {v.day}
                <small>
                  {v.kind === "due only"
                    ? (v.shortfall ? "Shortfall · " : "") + "After dues " + fmt(v.remaining ?? null)
                    : "Scheduled, payment not inferred"}
                </small>
              </span>
              <b>{fmt(v.amount)}</b>
            </div>
          ))}
          <small>
            Next 30 days assume only entered dues, with no new income or other spending. No
            transactions are created.
          </small>
          <details>
            <summary>Unconfirmed estimates · {s.candidates.length}</summary>
            {s.candidates.map((c) => (
              <p key={c.merchant}>
                {c.merchant} · {c.cadence} · {c.next_expected} · {fmt(c.typical_minor)}
              </p>
            ))}
          </details>
        </Card>
      </div>
      <Card title="Coverage & limitations" wide>
        {s.quality.reasons.length ? (
          <div className="tw-tags">
            {s.quality.reasons.map((reason) => (
              <span key={reason}>{reason}</span>
            ))}
          </div>
        ) : (
          <p>All checks passed for this recorded scope.</p>
        )}
        <p>
          Figures reflect recorded entries only. Gaps can make balances provisional. Valuations
          carry forward until updated. No market prices or returns are inferred.
        </p>
      </Card>
      <Card title="Financial indicators" wide>
        <div className="tw-indicators">
          {Object.entries(s.indicators).map(([k, m]) => (
            <details key={k}>
              <summary>
                {k}
                <b>
                  {m.reason
                    ? "Unavailable"
                    : ratio(
                        m.numerator,
                        m.denominator,
                        k === "Runway days" ? " days" : k === "Emergency months" ? " mo" : "%",
                      )}
                </b>
              </summary>
              <small>
                {m.definition} ·{" "}
                {m.reason ??
                  String(m.numerator) + " / " + String(m.denominator) + " (minor-unit inputs)"}
              </small>
            </details>
          ))}
        </div>
      </Card>
      <Evidence s={s} fmt={fmt} />
    </>
  );
}

export default function Twin({ id, p, open }: { id: string; p: Prefs; open: (n: string) => void }) {
  const today = iso(new Date());
  const [currency, change] = useState("INR"),
    [start, from] = useState(day(today, -89)),
    [end, to] = useState(today),
    [known, at] = useState("");
  const cache = useQueryClient();
  const valid = !!start && !!end && start <= end && end <= today && day(start, 365) >= end;
  const q = useQuery({
    queryKey: ["ledger", id, "twin", currency, start, end, known],
    retry: false,
    enabled: valid,
    refetchInterval: known ? false : 60000,
    queryFn: async ({ signal }) =>
      validate(
        await apiRequest<TwinState>(
          "/v1/twin/state?" +
            params({
              currency,
              starts: start,
              ends: end,
              known: known ? new Date(known).toISOString() : undefined,
            }),
          { signal },
        ),
        id,
        currency,
        start,
        end,
      ),
  });
  return (
    <div className="tw">
      <div className="fields">
        <label>
          Currency
          <select value={currency} onChange={(e) => change(e.target.value)}>
            {["INR", "USD", "EUR", "JPY", "CAD", "GBP", "AUD", "KWD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Compare from
          <input type="date" max={today} value={start} onChange={(e) => from(e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" max={today} value={end} onChange={(e) => to(e.target.value)} />
        </label>
        <label>
          As known at · local time
          <input type="datetime-local" value={known} onChange={(e) => at(e.target.value)} />
        </label>
        <button
          onClick={() => {
            at("");
            void q.refetch();
          }}
        >
          <History size={17} />
          Latest records
        </button>
      </div>
      {!valid ? (
        <p role="alert">Select an ordered period of up to 366 days.</p>
      ) : q.isError ? (
        <Retry error={q.error} retry={q.refetch} />
      ) : q.isPending ? (
        <Wait />
      ) : (
        <Report
          key={[currency, start, end, known, q.data.revision].join("/")}
          s={q.data}
          p={p}
          open={open}
          locked={!!known}
          saved={async () => {
            await cache.invalidateQueries({ queryKey: ["ledger", id] });
          }}
        />
      )}
    </div>
  );
}
