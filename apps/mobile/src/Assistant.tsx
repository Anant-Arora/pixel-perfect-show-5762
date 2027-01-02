import { canRemember } from "./security";
import React, { useState } from "react";
import { Alert } from "react-native";
import { useScope } from "./context";
import { useAction } from "./action";
import { Btn, Card, Field, Note, Title, Row, Stat, T, Load } from "./ui";
import { evidence, query } from "./core";
import type { Answer } from "./contracts";
export function Assistant() {
  const { a, api, grant, p, fmt, refresh, go, hidden, budget } = useScope(),
    [question, type] = useState(""),
    [language, select] = useState("en"),
    [answer, set] = useState<Answer>(),
    [remember, toggle] = useState(false),
    [reference, ref] = useState(""),
    [history, list] = useState(false),
    { run, busy, status } = useAction();
  const path = "/v1/assistant/history",
    memory = grant.permissions.memory === true;
  function ask(insights = false) {
    return run(async () => {
      const context = answer?.plan,
        thread = answer?.thread;
      set(undefined);
      const scope = { account_id: a.id, ...p };
      const data = insights
        ? await api<Answer>("/v1/insights?" + query(scope))
        : await api<Answer>("/v1/ask", "POST", {
            ...scope,
            question: question.trim(),
            language,
            remember: canRemember(grant.permissions, remember),
            thread,
            context,
            budget_minor: budget,
            reference: reference || undefined,
          });
      set(evidence(a, data));
      ref("");
      type("");
    });
  }
  return (
    <>
      <Card hero>
        <Title>Ask Cashronicle</Title>
        <Note>
          {a.label} · {p.starts} to {p.ends}
        </Note>
        <Row>
          {["English", "हिन्दी", "Hinglish"].map((x, i) => {
            const k = ["en", "hi", "hinglish"][i]!;
            return <Btn key={x} active={language === k} label={x} on={() => select(k)} />;
          })}
        </Row>
        <Field
          label={answer ? "Follow up" : "Your question"}
          multiline
          maxLength={500}
          value={question}
          onChangeText={type}
        />
        <Note>{question.length}/500</Note>
        <Btn label="Ask" disabled={busy || !question.trim()} active on={() => ask()} />
        {status}
        {answer && (
          <Btn
            label="Clear context"
            on={() => {
              set(undefined);
              type("");
              ref("");
            }}
          />
        )}
      </Card>
      {answer && (
        <Card>
          <Stat label={answer.status} value={answer.source} />
          <T>{hidden ? "Show amounts to read the answer." : answer.answer}</T>
          <Note>
            {answer.coverage} · {answer.plan.starts} — {answer.plan.ends}
          </Note>
          {!hidden && (
            <>
              <Note>{answer.method}</Note>
              {answer.facts.map((f, i) => (
                <Card key={i}>
                  <Stat
                    label={f.label}
                    value={
                      f.unit === "money"
                        ? fmt(f.value)
                        : f.unit === "bps"
                          ? f.value / 100 + "%"
                          : f.value + " " + f.unit
                    }
                  />
                  <Note>
                    {f.source} · {f.detail}
                  </Note>
                </Card>
              ))}
              {answer.evidence.map((v, i) =>
                /^[a-f0-9-]{36}$/i.test(v) ? (
                  <Btn
                    key={i}
                    label={"Reference " + v}
                    on={() => {
                      ref(v);
                      type("Show transaction");
                    }}
                  />
                ) : (
                  <Note key={i}>{v}</Note>
                ),
              )}
            </>
          )}
          <Btn label="Forecast chart" on={() => go("Forecast")} />
        </Card>
      )}
      <Btn label="Account insights" on={() => ask(true)} />
      {[
        "How much did I spend?",
        "Show my goals",
        "Forecast next 7 days",
        "मेरी बचत",
        "Mera kharcha",
      ].map((q) => (
        <Btn label={q} key={q} on={() => type(q)} />
      ))}
      <Field label="Optional transaction or scenario UUID" value={reference} onChangeText={ref} />
      <Load<{ translations: string[] }> path="/v1/assistant/glossary/budget">
        {(v) => <Note>{v.translations[["en", "hi", "hinglish"].indexOf(language)]}</Note>}
      </Load>
      {memory ? (
        <>
          <Btn
            label={remember ? "Stop remembering topics" : "Remember future topics"}
            on={() => toggle(!remember)}
          />
          <Btn label={history ? "Hide history" : "View topic history"} on={() => list(!history)} />
          {history && (
            <Load<{ content: string; created_at: string }[]> path={path}>
              {(v) => (
                <>
                  {v.map((x, i) => (
                    <Note key={i}>
                      {x.created_at} · {hidden ? "Hidden" : x.content}
                    </Note>
                  ))}
                  <Btn
                    label="Clear all topics"
                    on={() =>
                      Alert.alert("Erase history for every account?", "This cannot be undone.", [
                        { text: "Cancel" },
                        {
                          text: "Erase",
                          onPress: () =>
                            run(async () => {
                              await api(path, "DELETE");
                              refresh();
                            }),
                        },
                      ])
                    }
                  />
                </>
              )}
            </Load>
          )}
        </>
      ) : (
        <Note>Enable topic memory in Profile to save conversation topics.</Note>
      )}
    </>
  );
}
