import { useAction } from "./use-action";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { base, field, list, params, type Filters, type Scope, type Tx } from "./model";
import { Card, More, Pager, Retry, Wait } from "./parts";

export function Explorer({
  s,
  initial = {},
  recent = false,
}: {
  s: Scope;
  initial?: Filters;
  recent?: boolean;
}) {
  const [filters, set] = useState(initial),
    [page, jump] = useState(0),
    [entry, add] = useState(false),
    [detail, show] = useState<Tx>();
  const { r, a, key, fmt, refresh } = s;
  const limit = recent ? 5 : 25;
  const query = params({
    starts: r.starts,
    ends: r.ends,
    ...filters,
    limit: String(limit + 1),
    offset: String(page * limit),
  });
  const q = useQuery({
    queryKey: [...key, "transactions", query],
    staleTime: 15000,
    retry: false,
    queryFn: async ({ signal }) => {
      const result = await list<{ items: Tx[]; currency: string; revision: number }>(
        base(a) + "/transactions?" + query,
        signal,
      );
      if (result.revision !== r.revision || result.currency !== r.currency)
        throw Error("New activity detected. Refresh to continue.");
      return result.items;
    },
  });
  const apply = (f: Filters) => {
    set(f);
    jump(0);
    show(undefined);
  };
  const items = q.data ?? [];
  return (
    <Card
      title={recent ? "Recent activity" : "Transaction explorer"}
      wide={!recent}
      action={
        recent ? (
          <More onClick={() => s.drill({})} />
        ) : (
          <button onClick={() => add(!entry)}>
            <Plus />
            Manual entry
          </button>
        )
      }
    >
      {entry && <Entry s={s} close={() => add(false)} />}
      {!recent && (
        <form
          className="fields"
          key={JSON.stringify(filters)}
          onSubmit={(e) => {
            e.preventDefault();
            apply(Object.fromEntries(new FormData(e.currentTarget)) as Filters);
          }}
        >
          <label>
            Search merchant
            <input name="q" defaultValue={filters.q} placeholder="Search" maxLength={64} />
          </label>
          <label>
            Category
            <select name="category" defaultValue={filters.category}>
              <option value="">All categories</option>
              {Object.keys(r.categories).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Merchant
            <select name="merchant" defaultValue={filters.merchant}>
              <option value="">All merchants</option>
              {Object.keys(r.merchants).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select name="kind" defaultValue={filters.kind}>
              <option value="">All types</option>
              {["expense", "income", "transfer", "internal", "refund", "reversal"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              type="date"
              min={r.starts}
              max={r.ends}
              name="starts"
              defaultValue={filters.starts ?? r.starts}
            />
          </label>
          <label>
            To
            <input
              type="date"
              name="ends"
              min={r.starts}
              max={r.ends}
              defaultValue={filters.ends ?? r.ends}
            />
          </label>
          <button className="accent">Apply</button>
          <button type="button" onClick={() => apply({})}>
            Clear
          </button>
        </form>
      )}
      {detail && <Detail key={detail.id} s={s} tx={detail} close={() => show(undefined)} />}
      {q.isPending ? (
        <Wait />
      ) : q.isError ? (
        <Retry error={q.error} retry={refresh} />
      ) : !items.length ? (
        <p>No transactions match this selection.</p>
      ) : (
        items.slice(0, limit).map((t) => (
          <button
            className="row"
            key={t.id}
            onClick={() => {
              show(t);
              if (!recent) window.scrollTo(0, 0);
            }}
          >
            <i>{t.direction === "credit" ? <ArrowDownLeft /> : <ArrowUpRight />}</i>
            <span className="grow">
              {t.merchant}
              <small>
                {t.txn_date} · {t.category}
              </small>
            </span>
            <b className={t.direction === "credit" ? "positive" : ""}>
              {t.direction === "credit" ? "+" : "−"}
              {fmt(t.minor)}
            </b>
          </button>
        ))
      )}
      {!recent && (
        <Pager
          page={page}
          set={(n) => {
            jump(n);
            show(undefined);
          }}
          more={items.length > limit}
        />
      )}
    </Card>
  );
}
function Entry({ s, close }: { s: Scope; close: () => void }) {
  const [key] = useState(() => crypto.randomUUID());
  const act = useAction();
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        void act.run(async () => {
          await apiRequest(base(s.a) + "/transactions", {
            method: "POST",
            body: JSON.stringify({ ...data, key }),
          });
          await s.refresh();
          close();
        });
      }}
    >
      <label>
        Date
        <input type="date" min={s.r.starts} max={s.r.ends} required name="date" />
      </label>
      <label>
        Amount
        <input inputMode="decimal" required name="amount" />
      </label>
      <label>
        Description
        <input required name="description" maxLength={256} />
      </label>
      <label>
        Direction
        <select name="direction">
          <option>debit</option>
          <option>credit</option>
        </select>
      </label>
      <button disabled={act.busy}>Record transaction</button>
      {act.status}
    </form>
  );
}
type Change = {
  revision: number;
  previous: { category: string; merchant: string; kind: string; subcategory: string | null };
  replacement: { category: string; merchant: string | null };
};
function Detail({ s, tx, close }: { s: Scope; tx: Tx; close: () => void }) {
  const [page, set] = useState(0);
  const path = base(s.a) + "/transactions/" + tx.id;
  const history = useQuery({
    queryKey: [...s.key, "history", tx.id, page],
    queryFn: async ({ signal }) => {
      const res = await list<{ items: Change[]; revision: number }>(
        path + "/history?offset=" + page * 10 + "&limit=11",
        signal,
      );
      if (res.revision !== s.r.revision) throw Error("Refresh the account to see current edits.");
      return res.items;
    },
  });
  const cats = useQuery({
    queryKey: [...s.key, "categories"],
    queryFn: ({ signal }) => list<string[]>("/v1/categories", signal),
  });
  const act = useAction();
  const peers = useQuery({
    queryKey: [...s.key, "peers"],
    queryFn: ({ signal }) => list<import("./model").Account[]>("/v1/accounts?limit=200", signal),
    enabled: tx.transaction_type === "transfer",
  });
  return (
    <section className="inset" key={tx.id}>
      <div className="line">
        <h3>
          {tx.merchant} · {s.fmt(tx.minor)}
        </h3>
        <button onClick={close}>Close details</button>
      </div>
      <p>
        {tx.txn_date} · {tx.transaction_type} · {tx.category} · Source row {tx.source_row} · Import{" "}
        {tx.upload_id}
      </p>
      <p>
        Posting {tx.id} · Classification by {tx.classification.source}
        {tx.classification.similarity != null
          ? " · Name similarity " + tx.classification.similarity + " / 100"
          : ""}
      </p>
      {tx.classification.pair ? (
        <p>Linked internal transfer</p>
      ) : (
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act.run(async () => {
              await apiRequest(path, {
                method: "PUT",
                body: JSON.stringify({
                  revision: s.r.revision,
                  merchant: field(f, "merchant") || null,
                  category: field(f, "category"),
                  kind: field(f, "kind"),
                  remember: f.has("remember"),
                }),
              });
              await s.refresh();
              close();
            });
          }}
        >
          <label>
            Correct merchant
            <input name="merchant" defaultValue={tx.merchant} />
          </label>
          <label>
            Correct category
            <select name="category" defaultValue={tx.category} key={cats.data?.length}>
              {(cats.data ?? [tx.category]).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Classification
            <select name="kind" defaultValue={tx.transaction_type}>
              {[
                ...(tx.direction === "credit" ? ["income", "refund"] : ["expense"]),
                "internal",
                "transfer",
                "reversal",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" name="remember" /> Remember alias
          </label>
          <button className="accent" disabled={act.busy || !cats.data}>
            Save correction
          </button>
        </form>
      )}
      {cats.isError && <Retry error={cats.error} retry={cats.refetch} />}
      {tx.transaction_type === "transfer" && (
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const peer = peers.data?.find((x) => x.id === field(f, "peer"));
            if (peer)
              void act.run(async () => {
                await apiRequest("/v1/transfers", {
                  method: "POST",
                  body: JSON.stringify({
                    account_id: s.a.id,
                    id: tx.id,
                    revision: s.r.revision,
                    peer_account: peer.id,
                    peer_id: field(f, "posting"),
                    peer_revision: peer.revision,
                  }),
                });
                await s.refresh();
                close();
              });
          }}
        >
          <label>
            Opposite account
            <select name="peer" required>
              {peers.data
                ?.filter((x) => x.id !== s.a.id && x.currency === s.a.currency)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Opposite posting ID
            <input name="posting" required />
          </label>
          <button disabled={act.busy}>Link transfer</button>
        </form>
      )}
      {act.status}
      <h3>Correction history</h3>
      {history.isError ? (
        <Retry retry={s.refresh} error={history.error} />
      ) : history.data?.length === 0 ? (
        <p>No edits recorded.</p>
      ) : (
        history.data?.slice(0, 10).map((h) => (
          <p key={h.revision}>
            r{h.revision} · {h.previous.merchant} / {h.previous.category} →{" "}
            {h.replacement.merchant ?? h.previous.merchant} / {h.replacement.category}
            {!tx.classification.pair && (
              <button
                disabled={act.busy}
                onClick={() =>
                  void act.run(async () => {
                    await apiRequest(path, {
                      method: "PUT",
                      body: JSON.stringify({
                        ...h.previous,
                        revision: s.r.revision,
                        remember: false,
                      }),
                    });
                    await s.refresh();
                    close();
                  })
                }
              >
                Restore classification before r{h.revision}
              </button>
            )}
          </p>
        ))
      )}
      {(page > 0 || (history.data?.length ?? 0) > 10) && (
        <Pager page={page} set={set} more={(history.data?.length ?? 0) > 10} />
      )}
    </section>
  );
}
