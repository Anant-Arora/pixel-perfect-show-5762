import { useAction } from "./use-action";
import { lazy, Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SlidersHorizontal, ArrowUp, ArrowDown, Plus } from "lucide-react";
import { apiRequest } from "@/lib/api";
import {
  accounts,
  base,
  check,
  defaults,
  field,
  list,
  money,
  params,
  period,
  type Account,
  type Filters,
  type Prefs,
  type Range,
  type Report,
  type Scope,
} from "./model";
import { Card, Retry, Wait } from "./parts";
import { Dashboard } from "./dashboard";
import { Explorer } from "./explorer";
const Imports = lazy(() => import("./imports"));
type Props = {
  id: string;
  p: Prefs;
  view: string;
  open: (n: string) => void;
  update: (p: Prefs) => Promise<void>;
  busy: boolean;
};
export function Workspace(props: Props) {
  const { id, p, view, open, update, busy } = props;
  const cache = useQueryClient();
  const root = ["ledger", id];
  const [selected, select] = useState(""),
    [custom, setRange] = useState<Range>(),
    [filter, setFilter] = useState<Filters>({});
  const [notice, say] = useState("");
  const q = useQuery({
    queryKey: [...root, "accounts"],
    queryFn: ({ signal }) => accounts(signal),
    retry: false,
    staleTime: 15000,
    refetchInterval: 60000,
  });
  const all = q.data ?? [];
  const a = all.find((x) => x.id === (selected || p.account)) ?? all[0];
  const selectedRange = custom ?? (a ? period(a, p.period) : { starts: "", ends: "" });
  const targetYear = selectedRange.starts.slice(0, 4);
  const range =
    view === "Annual recap"
      ? { starts: targetYear + "-01-01", ends: targetYear + "-12-31" }
      : selectedRange;
  const budget = a ? p.budgets[a.id] : undefined;
  const key = [...root, a?.id ?? "", String(a?.revision), range.starts, range.ends, String(budget)];
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: root, refetchType: "none" });
    await cache.refetchQueries({ queryKey: [...root, "accounts"], type: "active" });
    await cache.refetchQueries({ queryKey: root, type: "active", stale: true });
  };
  const report = useQuery({
    queryKey: [...key, "report"],
    enabled: !!a && !["Accounts", "Customise", "Import"].includes(view),
    retry: false,
    staleTime: 15000,
    queryFn: async ({ signal }) =>
      check(
        await list<Report>(
          base(a!) + "/summary?" + params({ ...range, budget_minor: budget?.toString() }),
          signal,
        ),
        a!,
        range,
      ),
  });
  const act = useAction();
  function choose(id: string) {
    select(id);
    setRange(undefined);
    setFilter({});
    say("");
  }
  function go(n: string) {
    if (n !== "Transactions") setFilter({});
    open(n);
  }
  function drill(f: Filters) {
    if (view === "Annual recap") setRange(range);
    setFilter(f);
    open("Transactions");
  }
  const scope: Scope | undefined =
    a && report.data
      ? { a, r: report.data, fmt: money(a, p), key, drill, open: go, refresh, hidden: p.hidden }
      : undefined;
  const accountForm = (
    <Card title="Add an account" wide>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act.run(async () => {
            const result = await apiRequest<Account>("/v1/accounts", {
              method: "POST",
              body: JSON.stringify({
                label: field(f, "label"),
                currency: field(f, "currency"),
                zone: field(f, "zone"),
              }),
            });
            await refresh();
            choose(result.id);
            go("Import");
          });
        }}
      >
        <label>
          Account name
          <input name="label" pattern="[A-Za-z][ A-Za-z0-9.\-]{0,63}" required />
        </label>
        <label>
          Currency
          <select name="currency">
            {["INR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY", "KWD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Time zone
          <input
            name="zone"
            required
            defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone}
          />
        </label>
        <button disabled={act.busy} className="accent">
          <Plus />
          Create account
        </button>
      </form>
      {act.status}
    </Card>
  );
  if (q.isError)
    return (
      <>
        <Retry error={q.error} retry={q.refetch} />
        <button onClick={() => go("Privacy")}>Review financial consent</button>
      </>
    );
  if (q.isPending) return <Wait />;
  if (!a)
    return (
      <>
        <p>Add your first account to import a statement or record a transaction.</p>
        {accountForm}
      </>
    );
  const year = range.starts.slice(0, 4);
  const setYear = (y: string) => {
    setRange({ starts: y + "-01-01", ends: y + "-12-31" });
    setFilter({});
  };
  return (
    <main className="ledger">
      <div className="scope">
        <select aria-label="Account" value={a.id} onChange={(e) => choose(e.target.value)}>
          {all.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label} · {x.currency}
            </option>
          ))}
        </select>
        {view === "Annual recap" ? (
          <label>
            Recap year{" "}
            <input
              type="number"
              key={year}
              min="1900"
              max="9998"
              defaultValue={year}
              onBlur={(e) => {
                if (e.target.value.length === 4 && e.target.validity.valid) setYear(e.target.value);
              }}
            />
          </label>
        ) : (
          <>
            <select
              aria-label="Period"
              value={
                ["Month", "Previous month", "Quarter", "Year"].find(
                  (n) =>
                    period(a, n as Prefs["period"]).starts === range.starts &&
                    period(a, n as Prefs["period"]).ends === range.ends,
                ) ?? ""
              }
              onChange={(e) => {
                setRange(period(a, e.target.value as Prefs["period"]));
                setFilter({});
              }}
            >
              <option value="" disabled>
                Custom
              </option>
              {["Month", "Previous month", "Quarter", "Year"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            {(["starts", "ends"] as const).map((k) => (
              <input
                type="date"
                key={k}
                aria-label={k}
                value={range[k]}
                onChange={(e) => {
                  if (e.target.value) {
                    setRange({ ...range, [k]: e.target.value });
                    setFilter({});
                  }
                }}
              />
            ))}
          </>
        )}
        <button onClick={() => go("Customise")} aria-label="Customise dashboard">
          <SlidersHorizontal />
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {view === "Customise" ? (
        <Custom
          {...props}
          all={all}
          reset={() => {
            choose("");
            setRange(undefined);
          }}
        />
      ) : view === "Accounts" ? (
        <>
          {all.map((x) => (
            <button
              className="row"
              key={x.id}
              onClick={() => {
                choose(x.id);
                go("Overview");
              }}
            >
              {x.label} · {x.currency}
              <span>
                {x.zone} · r{x.revision}
              </span>
            </button>
          ))}
          {accountForm}
        </>
      ) : view === "Import" ? (
        <Suspense fallback={<Wait />}>
          <Imports
            key={a.id + range.starts + range.ends}
            {...{ a, range, refresh }}
            fmt={money(a, p)}
            cacheKey={key}
            done={(r, msg) => {
              say(msg);
              setRange(r);
              go("Overview");
            }}
          />
        </Suspense>
      ) : report.isError ? (
        <Retry retry={refresh} error={report.error} />
      ) : !scope ? (
        <Wait />
      ) : (
        <>
          <div className="coverage">
            <i className={scope.r.coverage} />
            {scope.r.coverage === "complete" ? "Complete period" : "Partial coverage"} ·{" "}
            {scope.r.covered_days} declared days · {a.currency} · Revision {a.revision}
            {report.isFetching ? " · Updating…" : ""}
          </div>
          {view === "Transactions" ? (
            <Explorer key={key.join(":")} s={scope} initial={filter} />
          ) : (
            <Dashboard
              key={key.join(":")}
              s={scope}
              view={view}
              p={p}
              update={update}
              busy={busy}
            />
          )}
        </>
      )}
    </main>
  );
}
function Custom({ all, p, update, busy, reset }: Props & { all: Account[]; reset: () => void }) {
  const [d, set] = useState(p);
  return (
    <Card title="Dashboard preferences">
      <div className="fields">
        <label>
          Preferred account
          <select value={d.account} onChange={(e) => set({ ...d, account: e.target.value })}>
            <option value="">First account</option>
            {all.map((x) => (
              <option value={x.id} key={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Default period
          <select
            value={d.period}
            onChange={(e) => set({ ...d, period: e.target.value as Prefs["period"] })}
          >
            {["Month", "Previous month", "Quarter", "Year"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      {(["dark", "hidden", "code"] as const).map((k, i) => (
        <label key={k} className="row">
          {["Dark theme", "Hide amounts", "Use currency codes"][i]}
          <input type="checkbox" checked={d[k]} onChange={() => set({ ...d, [k]: !d[k] })} />
        </label>
      ))}
      {d.order.map((name, i) => (
        <div key={name} className="row">
          <label>
            <input
              type="checkbox"
              checked={!d.off.includes(name)}
              onChange={() =>
                set({
                  ...d,
                  off: d.off.includes(name) ? d.off.filter((n) => n !== name) : [...d.off, name],
                })
              }
            />{" "}
            {name}
          </label>
          <span>
            {[-1, 1].map((n) => (
              <button
                key={n}
                aria-label={"Move " + name + (n < 0 ? " up" : " down")}
                disabled={!d.order[i + n]}
                onClick={() => {
                  const order = d.order.slice();
                  order.splice(i, 1);
                  order.splice(i + n, 0, name);
                  set({ ...d, order });
                }}
              >
                {n < 0 ? <ArrowUp /> : <ArrowDown />}
              </button>
            ))}
          </span>
        </div>
      ))}
      <div className="line">
        <button className="accent" disabled={busy} onClick={() => void update(d).then(reset)}>
          Save preferences
        </button>
        <button
          disabled={busy}
          onClick={() => {
            const next = { ...defaults, budgets: p.budgets };
            set(next);
            void update(next).then(reset);
          }}
        >
          Reset layout & preferences
        </button>
      </div>
    </Card>
  );
}
