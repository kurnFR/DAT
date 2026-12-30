import test from "node:test";
import assert from "node:assert/strict";
import { config } from "../lib/db.ts";

const values = {
  DAT_TARGET: "server-pilot",
  DAT_MODE: "synthetic",
  DAT_ORIGIN: "http://127.0.0.1:3200",
  DAT_SOURCE_TOKEN: "a".repeat(48),
  DAT_SCAN_MODE: "isolated",
  DATABASE_URL: "postgres://dat_app:" + "b".repeat(48) + "@db:5432/dat_pilot",
};
test("server pilot accepts only dedicated roles, local origin and synthetic settings", () => {
  assert.equal(config(values).url, values.DATABASE_URL);
  const owner = values.DATABASE_URL.replace("dat_app", "dat_owner");
  assert.equal(config({ ...values, DATABASE_URL: owner }).url, owner);
  for (const patch of [
    { DAT_TARGET: undefined },
    { DAT_TARGET: "production" },
    { DAT_MODE: "production" },
    { DATABASE_URL: owner.replace("dat_owner", "postgres") },
    { DATABASE_URL: owner.replace("@db:", "@elsewhere:") },
    { DATABASE_URL: owner.replace("dat_pilot", "dat_g1") },
    { DATABASE_URL: owner + "?options=x" },
    { DAT_ORIGIN: "https://example.invalid" },
    { DAT_SCAN_MODE: "disabled" },
    { DAT_DEMO_FAULT: "OFFLINE" },
    { DAT_STAMP_MODE: "offline" },
    { DAT_AI_MODE: "offline" },
  ])
    assert.throws(() => config({ ...values, ...patch }));
});

import { demoPickerEnabled } from "../lib/demo-mode.ts";
import { demoAccounts, matchesDemoAccount } from "../lib/demo-accounts.ts";
test("The role picker is restricted to the explicitly enabled local synthetic pilot", () => {
  const enabled = { ...values, DAT_DEMO_PICKER: "1" };
  assert.equal(demoPickerEnabled(enabled), true);
  assert.equal(demoPickerEnabled(values), false);
  for (const patch of [
    { DAT_TARGET: "standalone" },
    { DAT_MODE: "standalone" },
    { DAT_TARGET: undefined },
    { DAT_ORIGIN: "https://example.invalid" },
  ]) {
    assert.equal(demoPickerEnabled({ ...enabled, ...patch }), false);
  }
  assert.equal(new Set(demoAccounts.map((a) => a.id)).size, 18);
  for (const a of demoAccounts) {
    assert.ok(matchesDemoAccount(a));
    assert.ok(!matchesDemoAccount({ ...a, role: "ADMIN" }));
    assert.ok(!matchesDemoAccount({ ...a, dept: "DAT" }));
  }
});
