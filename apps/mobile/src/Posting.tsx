import { nativePicker } from "./security";
import React, { useState } from "react";
import { Alert } from "react-native";
import * as picker from "expo-document-picker";
import * as files from "expo-file-system/legacy";
import { randomUUID } from "expo-crypto";
import { useScope } from "./context";
import { Btn, Card, Field, Note, Row, Title, Load, Stat } from "./ui";
import { useAction } from "./action";
import { confirm, minor, validateFile, range, today } from "./core";
import type { Batch, Tx, Range, Session } from "./contracts";
export function AccountForm({ user, refresh }: { user: Session; refresh: () => void }) {
  const { api } = useScope(),
    { run, status } = useAction(),
    [label, set] = useState(""),
    [opening, amount] = useState(""),
    [anchor, recorded] = useState(""),
    [currency, cc] = useState(user.currency || "INR"),
    [zone, tz] = useState(user.zone || "Asia/Kolkata");
  return (
    <Card>
      <Title>New account</Title>
      <Field label="Name" value={label} onChangeText={set} />
      <Field label="Currency code" value={currency} onChangeText={cc} />
      <Field label="Time zone" value={zone} onChangeText={tz} />
      <Field label="Opening balance · optional" value={opening} onChangeText={amount} />
      <Field label="Opening day · YYYY-MM-DD" value={anchor} onChangeText={recorded} />
      {status}
      <Btn
        label="Create account"
        active
        on={() =>
          run(async () => {
            today(zone);
            const scale = new Intl.NumberFormat("en", {
              style: "currency",
              currency,
            }).resolvedOptions().maximumFractionDigits;
            if (opening || anchor) range(anchor, anchor);
            await api("/v1/accounts", "POST", {
              label,
              currency,
              zone,
              ...(opening
                ? {
                    opening_day: anchor,
                    opening_minor:
                      minor(opening.replace(/^-/, ""), scale ?? 2, true) *
                      (opening.startsWith("-") ? -1 : 1),
                  }
                : {}),
            });
            refresh();
          })
        }
      />
    </Card>
  );
}
export function Period({ change }: { change: (p: Range) => void }) {
  const { p, a, setBudget } = useScope(),
    [from, start] = useState(p.starts),
    [to, end] = useState(p.ends),
    [budget, type] = useState(""),
    { run, status } = useAction();
  return (
    <Card>
      <Title>Statement period</Title>
      <Field label="From · YYYY-MM-DD" value={from} onChangeText={start} />
      <Field label="Through" value={to} onChangeText={end} />
      <Field
        label="Monthly budget · this session"
        keyboardType="decimal-pad"
        value={budget}
        onChangeText={type}
      />
      {status}
      <Btn
        label="Apply to dashboard"
        on={() =>
          run(async () => {
            const next = range(from, to);
            if (budget) setBudget(minor(budget, a.scale));
            change(next);
          })
        }
      />
    </Card>
  );
}
export function Entry() {
  const { base, api, refresh, now, a } = useScope(),
    [date, set] = useState(now),
    [direction, dir] = useState("debit"),
    [amount, type] = useState(""),
    [description, name] = useState(""),
    [key] = useState(randomUUID),
    { run, status } = useAction();
  return (
    <Card>
      <Title>{a.label}</Title>
      <Field label="Posting date" value={date} onChangeText={set} />
      <Row>
        {["debit", "credit"].map((d) => (
          <Btn key={d} label={d} active={direction === d} on={() => dir(d)} />
        ))}
      </Row>
      <Field
        label={"Amount · " + a.currency}
        value={amount}
        keyboardType="decimal-pad"
        onChangeText={type}
      />
      <Field label="Description" value={description} onChangeText={name} />
      {status}
      <Btn
        active
        label="Record transaction"
        on={() =>
          run(async () => {
            minor(amount, a.scale);
            range(date, date);
            await api(base + "/transactions", "POST", {
              date,
              direction,
              amount,
              description,
              key,
            });
            refresh();
          })
        }
      />
    </Card>
  );
}
export function Imports() {
  const { api, base, refresh, fmt, a } = useScope(),
    [batch, set] = useState<Batch>(),
    [percent, progress] = useState(0),
    [keep, choose] = useState<number[]>([]),
    [offset, page] = useState(0),
    { run, status, busy } = useAction();
  function show(v: Batch) {
    set(v);
    choose([]);
    page(0);
  }
  const path = base + "/imports";
  return (
    <>
      <Card>
        <Title>{a.label} · CSV</Title>
        <Note>
          Up to 5 MiB. Review duplicates before posting. An interrupted preview can be reopened
          below or selected again.
        </Note>
        <Btn
          label={
            busy
              ? percent === 100
                ? "Reviewing…"
                : "Uploading " + percent + "%"
              : "Pick statement"
          }
          disabled={busy}
          on={() =>
            run(async () => {
              progress(0);
              nativePicker.open = true;
              const selection = await picker
                .getDocumentAsync({
                  type: "*/*",
                  copyToCacheDirectory: true,
                })
                .finally(() => {
                  nativePicker.open = false;
                });
              if (selection.canceled) return;
              const f = selection.assets[0]!;
              try {
                validateFile(f.name, f.size);
                const form = new FormData();
                form.append("file", {
                  uri: f.uri,
                  type: "text/csv",
                  name: "statement.csv",
                } as unknown as Blob);
                form.append("options", "{}");
                show(await api<Batch>(path + "/preview", "POST", form, undefined, progress));
              } finally {
                if (f.uri.startsWith(files.cacheDirectory!))
                  await files.deleteAsync(f.uri, { idempotent: true });
              }
            })
          }
        />
        {status}
      </Card>
      {batch && (
        <Card>
          <Title>{batch.state}</Title>
          <Note>
            {batch.starts} – {batch.ends} {batch.overlap ? "· overlaps another import" : ""}
          </Note>
          {batch.receipt ? (
            <Note>
              {batch.receipt.rows_accepted} accepted · {batch.receipt.rows_rejected} rejected
            </Note>
          ) : (
            <>
              {batch.rows.slice(offset, offset + 20).map((r) => (
                <Card key={r.line}>
                  <Stat label={"Line " + r.line + " · " + r.status} value={fmt(r.minor)} />
                  <Note>
                    {[r.date, r.merchant, r.direction, r.error, r.warning]
                      .filter(Boolean)
                      .join(" · ")}
                  </Note>
                  {r.status === "review" && (
                    <Btn
                      label={keep.includes(r.line) ? "Exclude" : "Keep this row"}
                      on={() =>
                        choose(
                          keep.includes(r.line)
                            ? keep.filter((x) => x !== r.line)
                            : [...keep, r.line],
                        )
                      }
                    />
                  )}
                </Card>
              ))}
              <Row>
                {offset > 0 && <Btn label="Previous" on={() => page(offset - 20)} />}
                {offset + 20 < batch.rows.length && (
                  <Btn label="Next" on={() => page(offset + 20)} />
                )}
              </Row>
              <Btn
                active
                label="Confirm import"
                on={() =>
                  Alert.alert(
                    "Post ready rows?",
                    keep.length + " reviewed rows selected. This changes your ledger.",
                    [
                      { text: "Cancel" },
                      {
                        text: "Confirm",
                        onPress: () =>
                          run(async () => {
                            await api(
                              path + "/" + batch.id + "/confirm",
                              "POST",
                              confirm(batch.revision, keep),
                            );
                            refresh();
                          }),
                      },
                    ],
                  )
                }
              />
            </>
          )}
        </Card>
      )}
      <Title>Import history</Title>
      <Load<Batch[]> path={path}>
        {(rows) =>
          rows.length ? (
            rows.map((r) => (
              <Btn
                key={r.id}
                label={r.starts + " · " + r.source + " · " + r.state}
                on={() => run(async () => show(await api<Batch>(path + "/" + r.id)))}
              />
            ))
          ) : (
            <Note>No uploads yet.</Note>
          )
        }
      </Load>
    </>
  );
}
export function Detail({ t }: { t: Tx }) {
  const { a, api, base, refresh, grant } = useScope(),
    { run, status } = useAction(),
    [merchant, set] = useState(t.merchant),
    [category, cat] = useState(t.category),
    [notes, type] = useState("");
  return (
    <>
      {status}
      <Note>{t.id}</Note>
      <Field label="Merchant" value={merchant} onChangeText={set} />
      <Load<string[]> path="/v1/categories">
        {(data) => (
          <Row>
            {data.map((k) => (
              <Btn key={k} label={k} active={k === category} on={() => cat(k)} />
            ))}
          </Row>
        )}
      </Load>
      <Btn
        label="Save correction"
        on={() =>
          run(async () => {
            await api(base + "/transactions/" + t.id, "PUT", {
              revision: a.revision,
              merchant,
              category,
              kind: t.transaction_type,
            });
            refresh();
          })
        }
      />
      {t.transaction_type === "expense" && grant.permissions.behavioural && (
        <Row>
          {["planned", "unplanned"].map((intent) => (
            <Btn
              key={intent}
              label={intent}
              on={() =>
                run(() => api(base + "/behaviour/labels/" + t.id, "PUT", { intent }), "Label saved")
              }
            />
          ))}
        </Row>
      )}
      {t.transaction_type === "expense" && grant.permissions.journal && (
        <>
          <Field label="Reflection · replaces previous entry" value={notes} onChangeText={type} />
          <Btn
            label="Save reflection"
            on={() =>
              run(() => api(base + "/behaviour/journal/" + t.id, "PUT", { notes }), "Journal saved")
            }
          />
        </>
      )}
    </>
  );
}
