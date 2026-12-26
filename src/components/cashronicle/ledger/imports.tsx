import { useAction } from "./use-action";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { base, list, type Range, type Account } from "./model";
import {
  validate,
  preview,
  confirmBatch,
  type Batch,
  type Preview,
} from "@/services/ledger-upload";
import { Card, Pager, Retry } from "./parts";
export default function Imports({
  a,
  range,
  fmt,
  refresh,
  cacheKey,
  done,
}: {
  a: Account;
  range: Range;
  fmt: (n: number) => string;
  refresh: () => Promise<void>;
  cacheKey: string[];
  done: (r: Range, msg: string) => void;
}) {
  const [file, set] = useState<File>(),
    [batch, stage] = useState<Preview>(),
    [keep, mark] = useState<number[]>([]),
    [page, jump] = useState(0),
    [history, setPage] = useState(0),
    [issues, filter] = useState(false);
  const act = useAction();
  const q = useQuery({
    queryKey: [...cacheKey, "imports", history],
    queryFn: ({ signal }) =>
      list<Batch[]>(base(a) + "/imports?limit=11&offset=" + history * 10, signal),
  });
  function reset() {
    mark([]);
    stage(undefined);
    jump(0);
    filter(false);
    act.note("");
  }
  function choose(f?: File) {
    if (act.busy) return;
    reset();
    set(undefined);
    if (f)
      try {
        validate(f);
        set(f);
      } catch {
        act.note("Choose a non-empty CSV up to 5 MiB.");
      }
  }
  const rows = batch?.rows.filter((r) => !issues || r.status !== "ready" || r.warning) ?? [];
  const kept = batch?.rows.filter((r) => r.status === "review" && keep.includes(r.line)) ?? [];
  const delta = kept.reduce((v, r) => v + (r.direction === "credit" ? 1 : -1) * (r.minor ?? 0), 0);
  return (
    <div className="tiles">
      <Card title="Import a statement" wide>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return;
            const f = new FormData(e.currentTarget);
            void act.run(async () => {
              reset();
              const b = await preview(a, file, {
                ...(f.has("declared") ? range : {}),
                order: f.get("order") || null,
                decimal_comma: f.has("comma"),
              });
              stage(b);
              void q.refetch();
            });
          }}
        >
          <fieldset disabled={act.busy}>
            <label
              className="drop"
              onDrop={(e) => {
                e.preventDefault();
                choose(e.dataTransfer.files[0]);
              }}
              onDragOver={(e) => e.preventDefault()}
            >
              <FileUp />
              {file?.name ?? "Drop a CSV here or choose a file"}
              <input
                type="file"
                aria-label="Statement CSV"
                accept=".csv,text/csv"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </label>
            <p>
              UTF-8 CSV · 5 MiB maximum · 10,000 rows. Include date, description and signed amount
              or debit and credit.
            </p>
            <label>
              <input type="checkbox" name="declared" onChange={reset} /> This statement covers{" "}
              {range.starts} to {range.ends}. Leave unchecked if unsure.
            </label>
            <div className="fields">
              <label>
                Date format
                <select name="order" onChange={reset}>
                  <option value="">Auto</option>
                  <option>DMY</option>
                  <option>MDY</option>
                </select>
              </label>
              <label>
                <input type="checkbox" name="comma" onChange={reset} /> Decimal comma
              </label>
              <button className="accent" disabled={!file}>
                Preview statement
              </button>
            </div>
          </fieldset>
        </form>
        {act.status}
        {batch && (
          <section className="inset">
            <h3>
              {batch.starts} — {batch.ends}
            </h3>
            {batch.receipt ? (
              <p>Already imported · {batch.receipt.rows_accepted} accepted. No new postings.</p>
            ) : (
              <>
                <p>
                  {Object.entries(batch.quality.counts)
                    .map(([n, c]) => c + " " + n)
                    .join(" · ")}{" "}
                  · {keep.length} retained after review
                </p>
                <p>
                  Ready credits {fmt(batch.quality.credit_minor)} · Ready debits{" "}
                  {fmt(batch.quality.debit_minor)} · Selected net{" "}
                  {fmt(batch.quality.net_minor + delta)}
                </p>
                {batch.overlap && (
                  <p role="alert">
                    Overlapping statement. Possible matches are skipped unless you select Keep.
                  </p>
                )}
                {batch.rows.some(
                  (r) =>
                    (r.date && (r.date < range.starts || r.date > range.ends)) ||
                    r.error?.includes("period"),
                ) && <p role="alert">Check rows outside the selected period.</p>}
                <label>
                  <input
                    type="checkbox"
                    checked={issues}
                    onChange={() => {
                      filter(!issues);
                      jump(0);
                    }}
                  />{" "}
                  Show exceptions only
                </label>
                {rows.slice(page * 25, page * 25 + 25).map((r) => (
                  <div className="row" key={r.line}>
                    <span>
                      #{r.line} · {r.date} {r.merchant}
                      <small>
                        {r.status} {r.error} {r.warning}
                      </small>
                    </span>
                    {r.minor != null && (
                      <b>
                        {r.direction} {fmt(r.minor)}
                      </b>
                    )}
                    {r.status === "review" && (
                      <label>
                        <input
                          type="checkbox"
                          disabled={act.busy}
                          checked={keep.includes(r.line)}
                          onChange={(e) =>
                            mark(
                              e.target.checked
                                ? [...keep, r.line]
                                : keep.filter((x) => x !== r.line),
                            )
                          }
                        />{" "}
                        Keep #{r.line}
                      </label>
                    )}
                  </div>
                ))}
                <Pager page={page} set={jump} more={rows.length > (page + 1) * 25} />
                {a.revision !== batch.revision ? (
                  <p>Account changed. Preview again.</p>
                ) : (
                  <button
                    disabled={act.busy || !(batch.quality.counts["ready"] || keep.length)}
                    className="accent"
                    onClick={() =>
                      void act.run(async () => {
                        const receipt = await confirmBatch(a, batch, keep);
                        await refresh();
                        done(
                          { starts: receipt.period_start, ends: receipt.period_end },
                          "Import confirmed · " +
                            receipt.rows_accepted +
                            " accepted · " +
                            receipt.rows_rejected +
                            " rejected or skipped",
                        );
                      })
                    }
                  >
                    Confirm import
                  </button>
                )}
              </>
            )}
          </section>
        )}
      </Card>
      <Card title="Import history" wide>
        {q.isError ? (
          <Retry retry={q.refetch} error={q.error} />
        ) : q.data?.length === 0 ? (
          <p>No imports yet.</p>
        ) : (
          q.data?.slice(0, 10).map((b) => (
            <button
              className="row"
              key={b.id}
              disabled={act.busy}
              onClick={() =>
                void act.run(async () => {
                  reset();
                  stage(
                    await list<Preview>(base(a) + "/imports/" + b.id, new AbortController().signal),
                  );
                })
              }
            >
              {b.starts} — {b.ends} · {b.source}
              <span>
                {b.state} · {b.receipt?.rows_accepted ?? "Pending"} accepted
              </span>
            </button>
          ))
        )}
        <Pager page={history} set={setPage} more={(q.data?.length ?? 0) > 10} />
      </Card>
    </div>
  );
}
