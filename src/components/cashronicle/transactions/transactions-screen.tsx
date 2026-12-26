import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { FileUp, Receipt, RotateCcw, Search } from "lucide-react";
import "./transactions.css";
import { useAnimatedNumber } from "@/components/cashronicle/nudge/use-animated-number";
import { fetchTransactions, type Txn } from "./tx-data";
import { SpendChart } from "./tx-chart";
import { DetailPanel } from "./tx-detail";
import { avatarColor, bucketKey, dayHeading, initial, inr, type Bucket } from "./tx-utils";

type Direction = "all" | "debit" | "credit";
type Sort = "new" | "old" | "high";
const PAGE = 40;

function matches(t: Txn, query: string) {
  const q = query.toLowerCase();
  return t.merchant.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
}

export function TransactionsScreen() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Txn[]>([]);
  const [demo, setDemo] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [direction, setDirection] = useState<Direction>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [mode, setMode] = useState<Bucket>("day");
  const [bucket, setBucket] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [open, setOpen] = useState<Txn | null>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await fetchTransactions();
      setItems(result.items);
      setDemo(result.demo);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const close = useCallback(() => setOpen(null), []);

  // Filtered by search, category and direction (the chart uses this list)
  const base = useMemo(
    () =>
      items.filter(
        (t) =>
          (direction === "all" || t.direction === direction) &&
          (category === "All" || t.category === category) &&
          (!query.trim() || matches(t, query.trim())),
      ),
    [items, direction, category, query],
  );

  // The list also applies the chart selection, then the sort order
  const list = useMemo(() => {
    const picked = bucket ? base.filter((t) => bucketKey(t.date, mode) === bucket) : base;
    const copy = [...picked];
    if (sort === "new") copy.sort((a, b) => b.date.localeCompare(a.date));
    else if (sort === "old") copy.sort((a, b) => a.date.localeCompare(b.date));
    else copy.sort((a, b) => b.amount - a.amount);
    return copy;
  }, [base, bucket, mode, sort]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of items) {
      if (direction !== "all" && t.direction !== direction) continue;
      if (query.trim() && !matches(t, query.trim())) continue;
      counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    }
    if (category !== "All" && !counts.has(category)) counts.set(category, 0);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [items, direction, query, category]);

  const spent = list.reduce((sum, t) => sum + (t.direction === "debit" ? t.amount : 0), 0);
  const received = list.reduce((sum, t) => sum + (t.direction === "credit" ? t.amount : 0), 0);
  const shownSpent = useAnimatedNumber(spent);
  const shownReceived = useAnimatedNumber(received);
  const shownCount = useAnimatedNumber(list.length);

  const dates = items.map((t) => t.date).sort();
  const range = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : "";

  const shown = list.slice(0, visible);
  const groups: { title: string; rows: Txn[] }[] = [];
  if (sort === "high") {
    groups.push({ title: "Largest first", rows: shown });
  } else {
    for (const t of shown) {
      const last = groups[groups.length - 1];
      if (last && last.rows[0]?.date === t.date) last.rows.push(t);
      else groups.push({ title: dayHeading(t.date), rows: [t] });
    }
  }

  const filtersActive =
    query.trim() !== "" || category !== "All" || direction !== "all" || bucket !== null;

  function clearFilters() {
    setQuery("");
    setCategory("All");
    setDirection("all");
    setBucket(null);
    setVisible(PAGE);
  }

  function changeMode(next: Bucket) {
    setMode(next);
    setBucket(null);
  }

  function askAbout(t: Txn) {
    const what =
      t.direction === "debit"
        ? `my ${inr(t.amount)} payment to ${t.merchant}`
        : `the ${inr(t.amount)} I received from ${t.merchant}`;
    try {
      sessionStorage.setItem("cr-pending-question", `Tell me about ${what} on ${t.date}.`);
    } catch {
      /* storage can be unavailable; the chat page simply opens empty */
    }
    void navigate({ to: "/ask" });
  }

  let rowIndex = 0;

  return (
    <div className="tx-root">
      <div className="tx-glow" aria-hidden />
      <div className="tx-wrap">
        <header className="tx-head tx-rise">
          <span className="tx-eyebrow">Activity</span>
          <h2>Your spending, day by day</h2>
          <p>
            {status === "ready" && items.length > 0
              ? `${items.length} transactions · ${range}`
              : "Everything from your uploaded statements, in one place."}
            {demo && status === "ready" ? <span className="tx-demo">Demo data</span> : null}
          </p>
        </header>

        {status === "loading" ? (
          <div className="tx-card" role="status" aria-label="Loading transactions">
            <div className="tx-skel">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
        ) : null}

        {status === "error" ? (
          <div className="tx-card">
            <div className="tx-state" role="alert">
              <span className="tx-state-ico">
                <RotateCcw size={24} aria-hidden />
              </span>
              <h3>We couldn't load your transactions</h3>
              <p>Something went wrong while loading. Your data is safe. Please try again.</p>
              <button type="button" className="tx-btn" onClick={() => void load()}>
                Try again
              </button>
            </div>
          </div>
        ) : null}

        {status === "ready" && items.length === 0 ? (
          <div className="tx-card">
            <div className="tx-state">
              <span className="tx-state-ico">
                <Receipt size={24} aria-hidden />
              </span>
              <h3>No transactions yet</h3>
              <p>Upload a bank statement CSV and your cleaned transactions will appear here.</p>
              <Link to="/upload" className="tx-btn">
                <FileUp size={16} aria-hidden /> Upload a statement
              </Link>
            </div>
          </div>
        ) : null}

        {status === "ready" && items.length > 0 ? (
          <>
            <div className="tx-summary">
              <div className="tx-stat tx-stat-spent tx-rise" style={{ "--i": 1 } as CSSProperties}>
                <small>Spent</small>
                <b>{inr(shownSpent)}</b>
              </div>
              <div className="tx-stat tx-stat-in tx-rise" style={{ "--i": 2 } as CSSProperties}>
                <small>Received</small>
                <b>{inr(shownReceived)}</b>
              </div>
              <div className="tx-stat tx-stat-count tx-rise" style={{ "--i": 3 } as CSSProperties}>
                <small>Transactions</small>
                <b>{shownCount}</b>
              </div>
            </div>

            <div className="tx-controls tx-rise" style={{ "--i": 3 } as CSSProperties}>
              <label className="tx-search">
                <Search size={16} aria-hidden />
                <input
                  className="tx-input"
                  type="search"
                  value={query}
                  placeholder="Search merchant or category"
                  aria-label="Search transactions"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisible(PAGE);
                  }}
                />
              </label>
              <div className="tx-seg" role="group" aria-label="Direction">
                <button
                  type="button"
                  aria-pressed={direction === "all"}
                  onClick={() => setDirection("all")}
                >
                  All
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "debit"}
                  onClick={() => setDirection("debit")}
                >
                  Spending
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "credit"}
                  onClick={() => setDirection("credit")}
                >
                  Income
                </button>
              </div>
              <select
                className="tx-select"
                value={sort}
                aria-label="Sort by"
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                <option value="new">Newest first</option>
                <option value="old">Oldest first</option>
                <option value="high">Highest amount</option>
              </select>
            </div>

            <div
              className="tx-chips tx-rise"
              style={{ "--i": 3 } as CSSProperties}
              role="group"
              aria-label="Category"
            >
              <button
                type="button"
                className="tx-chip"
                aria-pressed={category === "All"}
                onClick={() => setCategory("All")}
              >
                All
              </button>
              {categories.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  className="tx-chip"
                  aria-pressed={category === name}
                  onClick={() => setCategory(name)}
                >
                  {name}
                  <small>{count}</small>
                </button>
              ))}
            </div>

            <SpendChart
              items={base}
              mode={mode}
              onMode={changeMode}
              selected={bucket}
              onSelect={(key) => {
                setBucket(key);
                setVisible(PAGE);
              }}
            />

            <section className="tx-card tx-rise" style={{ "--i": 5 } as CSSProperties}>
              <div className="tx-card-head">
                <h3>
                  {list.length} {list.length === 1 ? "transaction" : "transactions"}
                </h3>
                {filtersActive ? (
                  <button type="button" className="tx-clear" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : null}
              </div>

              {list.length === 0 ? (
                <div className="tx-state" role="status">
                  <span className="tx-state-ico">
                    <Search size={24} aria-hidden />
                  </span>
                  <h3>No results</h3>
                  <p>
                    Nothing matches these filters. Try a different search, or clear the filters to
                    see everything.
                  </p>
                  <button type="button" className="tx-btn" onClick={clearFilters}>
                    Clear filters
                  </button>
                </div>
              ) : (
                <>
                  {groups.map((group) => (
                    <div key={group.title + (group.rows[0]?.id ?? "")}>
                      <h4 className="tx-group-title">{group.title}</h4>
                      <ul className="tx-rows">
                        {group.rows.map((t) => {
                          const i = Math.min(rowIndex++, 14);
                          const income = t.direction === "credit";
                          return (
                            <li key={t.id}>
                              <button
                                type="button"
                                className="tx-row"
                                style={{ "--i": i } as CSSProperties}
                                onClick={() => setOpen(t)}
                              >
                                <span
                                  className="tx-avatar"
                                  style={{ background: avatarColor(t.merchant) }}
                                >
                                  {initial(t.merchant)}
                                </span>
                                <span className="tx-main">
                                  <b>{t.merchant}</b>
                                  <span className="tx-meta">
                                    <span className="tx-cat">{t.category}</span>
                                    {t.recurring ? (
                                      <span className="tx-badge tx-badge-rec">
                                        Possible recurring
                                      </span>
                                    ) : null}
                                    {t.unusual ? (
                                      <span className="tx-badge tx-badge-rev">
                                        Review candidate
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                                <span className={`tx-amount ${income ? "tx-amount-in" : ""}`}>
                                  {income ? "+" : "-"}
                                  {inr(t.amount)}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                  {visible < list.length ? (
                    <button
                      type="button"
                      className="tx-more"
                      onClick={() => setVisible((v) => v + PAGE)}
                    >
                      Show more
                    </button>
                  ) : null}
                </>
              )}
            </section>
          </>
        ) : null}
      </div>

      {open ? (
        <DetailPanel
          txn={open}
          onClose={close}
          onAsk={askAbout}
          onNudge={() => void navigate({ to: "/nudge" })}
        />
      ) : null}
    </div>
  );
}
