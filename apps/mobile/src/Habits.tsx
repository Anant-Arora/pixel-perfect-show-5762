import React, { useState } from "react";
import { randomUUID } from "expo-crypto";
import * as notices from "expo-notifications";
import { useScope } from "./context";
import { useAction } from "./action";
import { Btn, Card, Field, Note, Title, Row, Stat, Load } from "./ui";
import { minor, day, verify } from "./core";
type Window = { gross: number; covered: number; active_days: number };
type Summary = {
  source: { account: string; revision: number; currency: string };
  previous: Window;
  current: Window;
  experiments: Record<string, { stage: string; value?: number; config: { objective: string } }>;
};
type Reflection = {
  account: string;
  currency: string;
  revision: number;
  note: string;
  after: number;
  scenarios: { name: string; closing: number; minimum: number }[];
};
type Settings = {
  enabled: boolean;
  quiet_start: number;
  quiet_end: number;
  topics: string[];
  paused_until: string | null;
};
type Decision = {
  id: string;
  verified: boolean;
  explanation: string;
  action: string;
  feedback: string | null;
};
export function Habits({ page }: { page: string }) {
  const { a, api, base, now, grant, fmt, refresh, go, hidden } = useScope(),
    [amount, type] = useState(""),
    [label, name] = useState(""),
    [result, show] = useState<Reflection>(),
    [key] = useState(randomUUID),
    { run, status } = useAction();
  const path = base + "/behaviour",
    perms = grant.permissions;
  function valid(v: Reflection | Summary["source"]) {
    verify(v.account === a.id && v.revision === a.revision && v.currency === a.currency);
  }
  if (page === "Reflection")
    return (
      <Card>
        <Title>Consider a purchase</Title>
        <Field
          label="Amount"
          value={amount}
          onChangeText={(x) => {
            type(x);
            show(undefined);
          }}
        />
        <Field
          label="Category"
          value={label}
          onChangeText={(x) => {
            name(x);
            show(undefined);
          }}
        />
        {status}
        <Btn
          label="Compare timing"
          on={() =>
            run(async () => {
              const v = await api<Reflection>(path + "/reflection", "POST", {
                amount: minor(amount, a.scale),
                category: label,
                day: now,
                revision: a.revision,
              });
              valid(v);
              show(v);
            })
          }
        />
        {result && (
          <>
            <Stat label="Available after purchase" value={fmt(result.after)} />
            {result.scenarios.map((x) => (
              <Stat key={x.name} label={x.name} value={fmt(x.closing)} />
            ))}
            <Note>{result.note}</Note>
          </>
        )}
      </Card>
    );
  if (page === "Journal" && perms.journal)
    return (
      <Load<Record<string, { notes?: string }>> path={path + "/journal"}>
        {(v) => (
          <>
            <Note>Add reflections from expense details.</Note>
            {status}
            {Object.entries(v).map(([id, x]) => (
              <Card key={id}>
                <Note>{hidden ? "Hidden" : x.notes}</Note>
                <Btn
                  label="Remove entry"
                  on={() =>
                    run(async () => {
                      await api(path + "/journal/" + id, "DELETE");
                      refresh();
                    })
                  }
                />
              </Card>
            ))}
          </>
        )}
      </Load>
    );
  if (page === "Reminders" && perms.recommendations)
    return (
      <Load<Settings> path={path + "/preferences"}>{(v) => <Preferences v={v} path={path} />}</Load>
    );
  if (page !== "Habits" || !perms.behavioural)
    return <Btn label="Review optional permissions in Profile" on={() => go("Profile")} />;
  return (
    <Load<Summary> path={path + "/summary"} validate={(v) => valid(v.source)}>
      {(v) => (
        <>
          {[v.current, v.previous].map((w, i) => (
            <Card key={i}>
              <Stat label={i ? "Previous spending" : "Current spending"} value={fmt(w.gross)} />
              <Note>
                {w.covered} days covered · {w.active_days} active days
              </Note>
            </Card>
          ))}
          <Card>
            <Title>Seven-day experiment</Title>
            <Field label="Objective" value={label} onChangeText={name} />
            <Field label="Gross spending target" value={amount} onChangeText={type} />
            {status}
            <Btn
              label="Start tracking"
              on={() =>
                run(async () => {
                  await api(path + "/experiments/" + key, "PUT", {
                    metric: "gross",
                    objective: label,
                    start: now,
                    end: day(now, 6),
                    target: minor(amount, a.scale),
                  });
                  refresh();
                })
              }
            />
          </Card>
          {Object.entries(v.experiments).map(([id, x]) => (
            <Stat key={id} label={x.config.objective + " · " + x.stage} value={fmt(x.value)} />
          ))}
        </>
      )}
    </Load>
  );
}
function Preferences({ v, path }: { v: Settings; path: string }) {
  const { api, refresh, grant } = useScope(),
    [start, from] = useState(String(v.quiet_start)),
    [end, to] = useState(String(v.quiet_end)),
    { run, status } = useAction();
  function save(enabled: boolean, pause = false) {
    return run(async () => {
      await api(path + "/preferences", "PUT", {
        ...v,
        enabled,
        quiet_start: Number(start),
        quiet_end: Number(end),
        topics: v.topics.length ? v.topics : ["reflection", "budget"],
        paused_until: pause ? new Date(Date.now() + 86400000).toISOString() : null,
      });
      refresh();
    });
  }
  return (
    <>
      <Card>
        <Field label="Quiet from · hour" value={start} onChangeText={from} />
        <Field label="Until · hour" value={end} onChangeText={to} />
        <Note>
          {v.enabled ? "Enabled" : "Disabled"} · {v.paused_until || "No pause"} ·{" "}
          {v.topics.join(", ") || "Reflection and budget"}
        </Note>
        {status}
        <Btn label="Enable and save" on={() => save(true)} />
        <Btn label="Pause for a day" on={() => save(v.enabled, true)} />
        <Btn label="Disable" on={() => save(false)} />
        {grant.permissions.notifications && (
          <Btn
            label="Send a private test notification"
            on={() =>
              run(async () => {
                await notices.setNotificationChannelAsync("general", {
                  name: "General",
                  importance: notices.AndroidImportance.DEFAULT,
                });
                if (!(await notices.requestPermissionsAsync()).granted)
                  throw Error("Notifications disabled");
                await notices.scheduleNotificationAsync({
                  content: { title: "Cashronicle", body: "Open the app to review your settings." },
                  trigger: { channelId: "general" },
                });
              }, "Test sent")
            }
          />
        )}
        <Btn
          label="Check for a suggestion"
          on={() =>
            run(async () => {
              await api(path + "/decisions/" + randomUUID(), "POST");
              refresh();
            })
          }
        />
      </Card>
      <Load<Decision[]> path={path + "/decisions"}>
        {(rows) =>
          rows
            .filter((d) => d.verified)
            .slice(0, 5)
            .map((d) => (
              <Card key={d.id}>
                <Note>{d.explanation}</Note>
                {d.action !== "none" && !d.feedback && (
                  <Row>
                    {["helpful", "irrelevant", "snooze", "dismissed"].map((event) => (
                      <Btn
                        key={event}
                        label={event}
                        on={() =>
                          run(async () => {
                            await api(path + "/decisions/" + d.id + "/feedback", "POST", { event });
                            refresh();
                          })
                        }
                      />
                    ))}
                  </Row>
                )}
              </Card>
            ))
        }
      </Load>
    </>
  );
}
