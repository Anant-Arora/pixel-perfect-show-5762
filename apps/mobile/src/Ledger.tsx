import { Timeline } from "./Timeline";
import { usePalette, useScope, Palette, Scope, light, dark } from "./context";
import React, { useState } from "react";
import { View, FlatList } from "react-native";
import { Bar, Btn, Card, Field, Load, Note, Row, Stat, T, Title } from "./ui";
import type { Report, Tx } from "./contracts";
import { activity, check, query, verify } from "./core";
export function Dashboard({ page }: { page: string }) {
  const { a, p, base, budget } = useScope();
  return (
    <Load<Report>
      path={base + "/summary?" + query({ ...p, budget_minor: budget || "" })}
      validate={(v) => check(a, v, p)}
    >
      {(r) => <Overview r={r} page={page} />}
    </Load>
  );
}
function Overview({ r, page }: { r: Report; page: string }) {
  const { fmt, go, filter, hidden } = useScope(),
    t = r.totals;
  const [tab, select] = useState("Categories"),
    [metric, choose] = useState("Spending");
  if (page === "Recurring")
    return (
      <>
        <Note>Possible subscriptions based on posting dates. Verify with the merchant.</Note>
        {!r.candidates.length && <Title>No recurring pattern yet</Title>}
        {r.candidates.map((x) => (
          <Card key={x.merchant}>
            <Stat label={x.merchant} value={fmt(x.typical_minor)} />
            <T>
              {x.cadence} · next expected {x.next_expected}
            </T>
            <Note>{x.evidence.join(" · ")}</Note>
            <Stat label="Price change" value={fmt(x.price_change_minor)} />
            <Note>
              {x.possible_missed ? "Possible missed payment. " : ""}
              {x.limitation}
            </Note>
            <Btn label="See payments" on={() => filter("", x.merchant)} />
          </Card>
        ))}
      </>
    );
  if (page === "Spending") {
    const cats = tab === "Categories",
      group = cats ? r.categories : r.merchants;
    return (
      <>
        <Row>
          {["Categories", "Merchants", "Calendar"].map((k) => (
            <Btn key={k} label={k} on={() => select(k)} active={tab === k} />
          ))}
        </Row>
        <Note>Gross purchases by group. Calendar shows expenditure after refunds.</Note>
        {tab === "Calendar"
          ? Object.entries(r.aggregates)
              .filter(([k]) => k.length === 10)
              .sort()
              .map(([k, v]) => <Stat key={k} label={k} value={fmt(v.expenditure)} />)
          : Object.entries(group)
              .sort((x, y) => y[1] - x[1])
              .map(([k, v]) => (
                <Card key={k}>
                  <Stat label={k} value={fmt(v)} />
                  {!hidden && <Bar value={v} max={t.gross} />}
                  {Object.entries(
                    (cats ? r.category_months[k] : r.merchant_details[k]?.monthly) || {},
                  ).map(([m, n]) => (
                    <Stat key={m} label={m} value={fmt(n)} />
                  ))}
                  <Btn label="View transactions" on={() => filter(cats ? k : "", cats ? "" : k)} />
                </Card>
              ))}
      </>
    );
  }
  if (page === "Ask")
    return (
      <Card>
        <Note>Offline examples · live questions require a connected build</Note>
        {["What did I spend?", "How much did I save?"].map((q, i) => (
          <Btn
            key={q}
            label={q}
            on={() => choose(i ? "Savings" : "Spending")}
            active={metric === (i ? "Savings" : "Spending")}
          />
        ))}
        <Stat label={metric} value={fmt(metric === "Savings" ? t.savings : t.expenditure)} />
        <Note>
          {metric === "Savings" ? "Income less expenditure" : "Gross purchases less refunds"} ·{" "}
          {t.count} sample entries
        </Note>
        <Btn label="Review evidence" on={() => filter()} />
      </Card>
    );
  return (
    <>
      <Card hero>
        <Row>
          <T color="#c4ffae" bold>
            NET CASH FLOW
          </T>
          <Note>{r.currency}</Note>
        </Row>
        <T size={34} bold>
          {fmt(t.net)}
        </T>
        <Stat label="Income" value={fmt(t.income)} />
        <Stat label="Expenditure" value={fmt(t.expenditure)} />
        {!hidden && <Bar value={t.expenditure} max={Math.max(t.income, t.expenditure)} />}
        <Btn label="Explore activity" icon="arrow-up-right" on={() => filter()} />
      </Card>
      {!t.count && <Title>No postings in this period</Title>}
      <Card>
        <Stat label="Closing balance" value={fmt(r.closing)} />
        <Stat label="Savings" value={fmt(t.savings)} />
        <Note>
          {r.covered_days} days · {r.coverage} coverage
          {r.balance_coverage ? "" : " · balance unverified"}
        </Note>
        <Stat
          label="Spending pace"
          value={
            r.velocity_ratio
              ? fmt(r.velocity_ratio[0]) + " / " + r.velocity_ratio[1] + " days"
              : "Insufficient data"
          }
        />
      </Card>
      {Object.entries(r.budgets).map(([m, b]) => (
        <Card key={m}>
          <Stat label={m + " budget"} value={b.budget == null ? "Unset" : fmt(b.budget)} />
          {b.budget != null && (
            <>
              {!hidden && <Bar value={b.spent} max={b.budget} />}
              <Stat label="Spent" value={fmt(b.spent)} />
              <Stat label={b.complete ? "Remaining" : "Partial month"} value={fmt(b.remaining)} />
            </>
          )}
        </Card>
      ))}
      <Timeline
        title="Spending on posting days"
        points={Object.entries(r.aggregates)
          .filter(([k]) => k.length === 10)
          .sort()
          .map(([date, v]) => ({ date, amount: v.expenditure, detail: v.count + " transactions" }))}
      />
      <Btn label="Spending breakdown" icon="pie-chart" on={() => go("Spending")} />
      <Btn label="Recurring payments" icon="repeat" on={() => go("Recurring")} />
      <Title>Recent activity</Title>
      <Activity recent />
    </>
  );
}
type Results = { revision: number; currency: string; items: Tx[] };
export function Activity({
  category = "",
  merchant = "",
  recent = false,
  detail,
}: {
  category?: string;
  merchant?: string;
  recent?: boolean;
  detail?: (t: Tx) => React.ReactNode;
}) {
  const { fmt, p, a, base, refresh, go, demo } = useScope(),
    [page, set] = useState(0),
    [q, search] = useState(""),
    [draft, type] = useState(""),
    [id, open] = useState(""),
    [clear, reset] = useState(false);
  return (
    <>
      {!recent && (
        <>
          <Row>
            {!demo && (
              <>
                <Btn label="Add entry" on={() => go("Entry")} />
                <Btn label="Import CSV" on={() => go("Import")} />
              </>
            )}
            {!clear && (category || merchant) ? (
              <Btn
                label={"Clear " + (category || merchant)}
                on={() => {
                  reset(true);
                  set(0);
                }}
              />
            ) : null}
          </Row>
          <Field
            label="Find a merchant"
            maxLength={64}
            value={draft}
            onChangeText={type}
            onSubmitEditing={() => {
              search(draft);
              set(0);
            }}
          />
          <Btn
            label="Search"
            on={() => {
              search(draft);
              set(0);
            }}
          />
        </>
      )}
      <Load<Results>
        path={base + activity(p, page, q, clear ? "" : category, clear ? "" : merchant)}
        validate={(v) => verify(v.revision === a.revision && v.currency === a.currency)}
      >
        {(v) => {
          const item = (t: Tx) => (
            <Card key={t.id}>
              <Stat
                label={t.merchant}
                value={(t.direction === "credit" ? "+" : "−") + fmt(t.minor)}
              />
              <Note>
                {t.txn_date} · {t.category}
              </Note>
              {!recent && (
                <Btn
                  label={id === t.id ? "Close details" : "Details"}
                  on={() => open(id === t.id ? "" : t.id)}
                />
              )}
              {id === t.id && (
                <>
                  <Note>
                    {t.transaction_type} · row {t.source_row} · {t.classification.source}
                  </Note>
                  {detail?.(t)}
                </>
              )}
            </Card>
          );
          return recent ? (
            <>{v.items.slice(0, 3).map(item)}</>
          ) : (
            <FlatList
              style={{ flex: 1 }}
              initialNumToRender={5}
              keyboardShouldPersistTaps="handled"
              refreshing={false}
              onRefresh={refresh}
              data={v.items.slice(0, 30)}
              keyExtractor={(t) => t.id}
              renderItem={({ item: t }) => item(t)}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
              ListEmptyComponent={<Note>No matching transactions.</Note>}
              ListFooterComponent={
                <Row>
                  {page > 0 && <Btn label="Previous" on={() => set(page - 1)} />}
                  {v.items.length > 30 && <Btn label="Next" on={() => set(page + 1)} />}
                </Row>
              }
            />
          );
        }}
      </Load>
    </>
  );
}
