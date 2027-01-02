import test from "node:test";
import assert from "node:assert/strict";
import { adapter } from "../src/demo";
import {
  activity,
  check,
  money,
  minor,
  range,
  back,
  navigate,
  validateFile,
  confirm,
  Cache,
} from "../src/core";
import type { Account, Report } from "../src/contracts";
test("offline ledger reconciles both periods", async () => {
  const [a] = await adapter.api<Account[]>("/v1/accounts");
  for (const d of ["01", "25"]) {
    const p = range("2026-12-" + d, "2026-12-31"),
      r = await adapter.api<Report>("/v1/accounts/sample/summary?starts=" + p.starts);
    check(a!, r, p);
    assert.throws(() => check({ ...a!, revision: 0 }, r, p));
    assert.equal(money(r.closing, a!, true), "••••");
  }
});
test("Android back and tabs", () => assert.deepEqual(back(navigate(["Home"], "Twin")), ["Home"]));
test("precision", () => {
  assert.equal(minor("23.1", 2), 2310);
  assert.throws(() => minor("1.123", 2));
});
test("CSV limits and explicit review", () => {
  assert.throws(() => validateFile("x.csv", 5242881));
  assert.deepEqual(confirm(1, [2, 2]), { revision: 1, keep: [2] });
});
test("activity offset", () =>
  assert.match(activity(range("2026-01-01", "2026-01-02"), 2), /offset=60/));
test("logout aborts reads", async () => {
  const c = new Cache(adapter.api),
    p = c.run("/v1/accounts");
  c.clear();
  await assert.rejects(p);
});
import { allowedSession, authLink, canRemember } from "../src/security";
import { evidence, forecast, verify, validDate, explain } from "../src/core";
import type { Answer, Forecast, Twin, Planning, Tx } from "../src/contracts";
import sample from "../src/sample.json";
const a = sample.account;
test("restore requires confirmed email and active server session", () => {
  assert.equal(allowedSession("x", "x", "confirmed", true), true);
  assert.equal(allowedSession("x", "x", "confirmed", false), false);
  assert.equal(allowedSession("x", "x", undefined, true), false);
  assert.equal(allowedSession("x", "y", "confirmed", true), false);
});
test("PKCE accepts only the matching app and recovery path", () => {
  const redirect = "com.cashronicle.mobile.staging://auth/";
  assert.deepEqual(authLink(redirect + "recover?code=one", redirect), {
    code: "one",
    recovery: true,
  });
  for (const url of [
    "https://fake.test/recover?code=x",
    redirect + "verify#token=one",
    redirect + "recover/extra?code=x",
  ])
    assert.throws(() => authLink(url, redirect));
});
test("account mismatch blocks financial cards", () =>
  assert.throws(() =>
    check(
      { ...a, id: "second" },
      sample.reports["2026-12-01"] as unknown as Report,
      range("2026-12-01", "2026-12-31"),
    ),
  ));
test("exact INR, JPY and hidden unknown amounts", () => {
  assert.equal(money(123456789, a), "₹12,34,567.89");
  assert.equal(money(18, { ...a, scale: 0, currency: "JPY" }), "JPY 18");
  assert.equal(money(null, a), "Unknown");
  assert.throws(() => money(2 ** 54, a));
});
test("month and leap dates", () => {
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2024-02-29"), true);
  assert.throws(() => range("2025-01-01", "2026-02-01"));
});
test("reject wrong file and empty selection", () => {
  assert.throws(() => validateFile("bank.pdf", 200));
  assert.throws(() => validateFile("bank.csv", 0));
  validateFile("a.CSV", 5242880);
});
test("read-only demo rejects posting and private routes", async () => {
  await assert.rejects(adapter.api("/v1/accounts", "POST", {}));
  await assert.rejects(adapter.api("/privacy/export"));
});
test("drilldown only returns matching merchant for period", async () => {
  const r = await adapter.api<{ items: Tx[] }>(
    "/v1/accounts/sample" + activity(range("2026-12-25", "2026-12-31"), 0, "", "", "Soundwave"),
  );
  assert.deepEqual(
    r.items.map((x) => x.id),
    ["29"],
  );
});
test("twin closing snapshot matches report", async () => {
  const r = await adapter.api<Twin>("/v1/twin/state");
  assert.equal(r.history[1]?.liquidity, sample.reports["2026-12-01"].closing);
});
test("forecast cannot substitute another horizon or owner", async () => {
  const v = await adapter.api<Forecast>("/v1/accounts/sample/forecast", "POST", { horizon: 7 });
  assert.equal(forecast(a, a.id, v, v.end, 7).samples, 0);
  assert.throws(() => forecast(a, a.id, v, v.end, 30));
  assert.throws(() => forecast(a, "second", v, v.end, 7));
});
test("goal remains separate from posted cash", async () => {
  const plan = await adapter.api<Planning>("/v1/accounts/sample/planning");
  assert.equal(plan.goals[0]?.funded, 7200000);
  assert.equal(plan.ledger, a.revision);
});
test("topic memory needs both independent approvals", () => {
  assert.equal(canRemember({ memory: true }, false), false);
  assert.equal(canRemember({ behavioural: true }, true), false);
  assert.equal(canRemember({ memory: true }, true), true);
});
test("assistant blocks stale or unsafe monetary facts", () => {
  const v = {
    currency: a.currency,
    scale: a.scale,
    plan: { account_id: a.id, revision: a.revision },
    facts: [{ value: 23 }],
  } as Answer;
  assert.equal(evidence(a, v), v);
  assert.throws(() => evidence({ ...a, revision: 2 }, v));
  v.facts[0]!.value = 2 ** 54;
  assert.throws(() => evidence(a, v));
});
test("aborted request does not populate cache", async () => {
  const c = new Cache(adapter.api),
    ctrl = new AbortController(),
    p = c.run("/v1/accounts", "GET", undefined, ctrl.signal);
  ctrl.abort();
  await assert.rejects(p);
  assert.deepEqual(await c.run("/v1/accounts"), [a]);
});
test("redacted error messages guide retry and reauthentication", () => {
  assert.match(explain(401), /Sign in/);
  assert.match(explain(409), /Refresh/);
  assert.match(explain(503), /retry/);
});
import { compareScope } from "../src/core";
test("scenario replay distinguishes frozen and current revisions", () => {
  const x = {
    source: { account: a.id, ledger: 0, currency: a.currency },
    stale: false,
    results: [],
  };
  assert.throws(() => compareScope(a, x));
  compareScope(a, { ...x, stale: true });
  assert.throws(() => compareScope({ ...a, id: "other" }, { ...x, stale: true }));
});
