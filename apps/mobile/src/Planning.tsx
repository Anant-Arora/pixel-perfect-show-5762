import { Timeline } from "./Timeline";
import React, { useState } from "react";
import { randomUUID } from "expo-crypto";
import { useScope } from "./context";
import { useAction } from "./action";
import { Btn, Card, Field, Note, Title, Row, Stat, Bar, Load, T } from "./ui";
import { day, forecast, minor, query, verify, compareScope } from "./core";
import type { Comparison, Forecast, Goal, Planning, Twin } from "./contracts";
function decimal(n: number, scale: number) {
  const s = String(n).padStart(scale + 1, "0");
  return scale ? s.slice(0, -scale) + "." + s.slice(-scale) : s;
}
export function Insights({ page }: { page: string }) {
  const { base, a, p, user, fmt, budget, demo } = useScope(),
    [h, set] = useState(7),
    [draft, type] = useState(""),
    [known, cut] = useState("");
  if (page === "Goals" || page === "Scenarios")
    return (
      <Load<Planning>
        path={base + "/planning"}
        validate={(v) => verify(v.currency === a.currency && v.ledger === a.revision)}
      >
        {(v) => <Planner v={v} compare={page === "Scenarios"} />}
      </Load>
    );
  if (page === "Forecast")
    return (
      <>
        <Row>
          {[7, 30].map((n) => (
            <Btn key={n} label={n + " days"} active={h === n} on={() => set(n)} />
          ))}
        </Row>
        <Load<Forecast>
          path={base + "/forecast"}
          body={{ horizon: h, end: p.ends, revision: a.revision, budget }}
          validate={(v) => forecast(a, user.id, v, p.ends, h)}
        >
          {(v) => (
            <>
              <Card hero>
                <Title>{v.status}</Title>
                <Note>{v.reasons.join(" · ")}</Note>
                {!demo && (
                  <T>
                    {v.version} · {v.days} observed days · {v.samples} draws
                  </T>
                )}
              </Card>
              {v.samples > 0 && v.status !== "insufficient" && (
                <>
                  <Note>
                    Projected medians with 80% prediction intervals. Risks depend on model
                    assumptions.
                  </Note>
                  {Object.entries(v.bands).map(([k, b]) => (
                    <Card key={k}>
                      <Stat label={k} value={fmt(b.median)} />
                      <Note>
                        {fmt(b.low)} to {fmt(b.high)} · {b.method}
                      </Note>
                    </Card>
                  ))}
                  {Object.entries(v.risks).map(([k, x]) => (
                    <Stat key={k} label={k} value={(x * 100).toFixed(1) + "%"} />
                  ))}
                  <Timeline
                    key={h}
                    title="Projected balance"
                    points={v.trajectory.map((d) => ({
                      date: d.day,
                      amount: d.mean_close,
                      detail: fmt(d.low) + " to " + fmt(d.high),
                    }))}
                  />
                </>
              )}
            </>
          )}
        </Load>
      </>
    );
  return (
    <>
      <Note>Portfolio across all {a.currency} accounts. Unknown balances stay unknown.</Note>
      {!demo && (
        <Card>
          <Field
            label="Recorded by · UTC timestamp or blank for latest"
            placeholder="2026-12-01T12:00:00Z"
            value={draft}
            onChangeText={type}
          />
          <Btn label="Reconstruct position" on={() => cut(draft)} />
        </Card>
      )}
      <Load<Twin>
        path={"/v1/twin/state?" + query({ ...p, currency: a.currency, known })}
        validate={(v) =>
          verify(
            v.owner === user.id &&
              v.currency === a.currency &&
              v.ledger_revisions[a.id] === a.revision,
          )
        }
      >
        {(v) => <Portfolio key={v.known} v={v} edit={!demo && !known} />}
      </Load>
    </>
  );
}
function Portfolio({ v, edit }: { v: Twin; edit: boolean }) {
  const { a, api, refresh, fmt, now, hidden } = useScope(),
    [ix, set] = useState(v.history.length - 1),
    [kind, select] = useState("asset"),
    [label, name] = useState(""),
    [amount, type] = useState(""),
    [effective, date] = useState(now),
    [entity, pick] = useState<string>(),
    [request_id] = useState(randomUUID),
    { run, status } = useAction();
  const d = v.history[ix],
    first = v.history[0];
  return (
    <>
      <Card hero>
        <Note>Net worth · {d?.day}</Note>
        <T bold size={30}>
          {fmt(d?.net_worth)}
        </T>
        <Stat label="Period opening snapshot" value={fmt(first?.net_worth)} />
        <Stat label="Liquidity" value={fmt(d?.liquidity)} />
        <Stat label="Assets" value={fmt(d?.assets)} />
        <Stat label="Debt" value={fmt(d?.debt)} />
        <Row>
          <Btn label="Earlier" disabled={ix <= 0} on={() => set(ix - 1)} />
          <Btn label="Later" disabled={ix >= v.history.length - 1} on={() => set(ix + 1)} />
        </Row>
      </Card>
      <Timeline
        title="Liquidity"
        points={v.history.map((x) => ({ date: x.day, amount: x.liquidity }))}
      />
      <Note>
        Recorded by {v.known} · {v.quality.reasons.join(" · ")}
      </Note>
      {Object.entries(v.indicators).map(([k, m]) => (
        <Card key={k}>
          <Stat
            label={k}
            value={
              m.reason ||
              (hidden ? "••••" : m.denominator ? m.numerator + " / " + m.denominator : "Unknown")
            }
          />
          <Note>{m.definition}</Note>
        </Card>
      ))}
      <Title>Latest positions in view</Title>
      {v.positions.map((x) => (
        <Card key={x.entity}>
          <Stat label={x.kind + " · " + x.label} value={fmt(x.minor)} />
          {edit && ["asset", "debt"].includes(x.kind) && (
            <Btn
              label="Revalue"
              on={() => {
                pick(x.entity);
                select(x.kind);
                name(x.label);
                type("");
              }}
            />
          )}
        </Card>
      ))}
      {edit && (
        <Card>
          <Title>{entity ? "Update valuation" : "New holding"}</Title>
          <Row>
            {["asset", "debt"].map((k) => (
              <Btn
                key={k}
                label={k}
                active={kind === k}
                on={() => {
                  pick(undefined);
                  select(k);
                }}
              />
            ))}
          </Row>
          <Field label="Label" value={label} onChangeText={name} />
          <Field label="Value" value={amount} keyboardType="decimal-pad" onChangeText={type} />
          <Field label="Effective date" value={effective} onChangeText={date} />
          {status}
          <Btn
            label="Record valuation"
            on={() =>
              run(async () => {
                await api("/v1/twin/events", "POST", {
                  revision: v.revision,
                  request_id,
                  entity: entity || request_id,
                  effective,
                  kind,
                  data: {
                    label,
                    currency: a.currency,
                    class_name: "other " + kind,
                    minor: minor(amount, a.scale, true),
                  },
                });
                refresh();
              })
            }
          />
        </Card>
      )}
      {v.events
        .slice(-40)
        .reverse()
        .map((e) => (
          <Stat key={e.id} label={e.effective + " · " + e.data.label} value={fmt(e.data.minor)} />
        ))}
    </>
  );
}
function Planner({ v, compare }: { v: Planning; compare: boolean }) {
  const { base, fmt, a, demo, api, refresh, hidden } = useScope(),
    [goal, edit] = useState<Goal>(),
    [values, set] = useState<Record<string, string>>({}),
    [request] = useState(randomUUID),
    [id] = useState(randomUUID),
    [result, show] = useState<Comparison>(),
    { run, status } = useAction();
  const path = base + "/planning",
    scope = { revision: v.revision, twin: v.twin, day: v.day };
  function field(k: string, label: string) {
    return (
      <Field
        key={k}
        label={label}
        value={values[k] || ""}
        onChangeText={(x) => {
          show(undefined);
          set({ ...values, [k]: x });
        }}
      />
    );
  }
  function n(k: string) {
    return minor(values[k] || "0", a.scale, true);
  }
  const save = (data: object) =>
    run(async () => {
      await api(path, "PUT", { request, id, ...scope, ...data });
      refresh();
    });
  function accept(x: Comparison) {
    compareScope(a, x);
    show(x);
  }
  function plan() {
    return {
      horizon: 30,
      assumptions: {
        income: n("income"),
        essential: n("essential"),
        reserve: n("reserve"),
        surplus: n("surplus"),
      },
      alternatives: ["purchase", "emergency"].map((kind) => ({
        name: kind,
        events: [{ kind, start: day(v.day, 1), amount: minor(values[kind] || "", a.scale) }],
      })),
    };
  }
  if (compare)
    return (
      <>
        <Card>
          <Title>What if?</Title>
          <Note>
            30-day simulations from {v.day}. Saving a plan never posts a transaction. Blank
            assumptions mean zero.
          </Note>
          {field("name", "Scenario name")}
          {["income", "essential", "surplus", "reserve", "purchase", "emergency"].map((k) =>
            field(k, k),
          )}
          {status}
          <Btn
            label="Compare alternatives"
            active
            on={() =>
              run(async () =>
                accept(
                  await api<Comparison>(path + "/compare", "POST", { ...scope, plan: plan() }),
                ),
              )
            }
          />
          {result && !result.stale && values.purchase && (
            <Btn
              label="Save these assumptions"
              on={() => save({ action: "save", name: values.name, plan: plan() })}
            />
          )}
        </Card>
        {result?.stale && <Note>Historical comparison · source has changed</Note>}
        {result?.results.map((x) => (
          <Card key={x.name}>
            <Title>{x.name}</Title>
            <Stat label="Closing" value={fmt(x.closing)} />
            <Stat label="Reserve" value={fmt(x.reserve)} />
            <Stat label="Cost vs baseline" value={fmt(x.cost_delta)} />
            <Stat label="Runway" value={x.runway + " days"} />
            <Note>{x.shortfall ? "First shortfall " + x.shortfall : "No projected shortfall"}</Note>
          </Card>
        ))}
        {v.saved.map((s) => (
          <Btn
            key={s.id}
            label={"Open " + s.name + (s.stale ? " · outdated" : "")}
            on={() =>
              run(async () => {
                set({});
                accept(await api<Comparison>(path + "/saved/" + s.id));
              })
            }
          />
        ))}
      </>
    );
  return (
    <>
      {v.goals.map((g) => (
        <Card key={g.id}>
          <Title>{g.name}</Title>
          <Stat label="Saved" value={fmt(g.funded)} />
          {!hidden && <Bar value={g.funded} max={g.target} />}
          <Stat label={g.deadline} value={fmt(g.target)} />
          <Stat label="Planned contribution" value={fmt(g.planned)} />
          {!demo && !hidden && (
            <Btn
              label="Edit goal"
              on={() => {
                edit(g);
                set({
                  name: g.name,
                  deadline: g.deadline,
                  ...Object.fromEntries(
                    (["target", "planned", "funded"] as const).map((k) => [
                      k,
                      decimal(g[k], a.scale),
                    ]),
                  ),
                });
              }}
            />
          )}
        </Card>
      ))}
      {!demo && (
        <Card>
          <Title>{goal ? "Edit goal" : "New monthly goal"}</Title>
          {["name", "target", "funded", "planned", "deadline"].map((k) => field(k, k))}
          {status}
          <Btn
            label="Save goal"
            on={() =>
              run(async () => {
                const key = goal?.id || id;
                await api(path, "PUT", {
                  action: "goal",
                  id: key,
                  request,
                  ...scope,
                  goal: {
                    ...goal,
                    id: key,
                    name: values.name,
                    target: n("target"),
                    funded: n("funded"),
                    planned: n("planned"),
                    deadline: values.deadline,
                  },
                });
                refresh();
              })
            }
          />
        </Card>
      )}
    </>
  );
}
