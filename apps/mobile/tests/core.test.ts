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
