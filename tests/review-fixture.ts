import { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { config, demoPassword, digest, pool, tx } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { handle } from "../lib/http.ts";
import { allSamples } from "../lib/fixtures.ts";
import { source } from "../scripts/source.mjs";
import { signedHeaders } from "../lib/signatures.ts";

const { origin, token } = config();
let sec: string,
  director: string,
  paper: string,
  control: string,
  other: string,
  pic: string,
  manager: string;
async function req(
  path: string,
  cookie: string,
  data?: unknown,
  key = "",
  headers: Record<string, string> = {},
) {
  const res = await handle(
    new Request(origin + "/api/" + path, {
      method: data === undefined ? "GET" : "POST",
      headers: { origin, cookie, "Idempotency-Key": key, ...headers },
      body:
        data instanceof FormData
          ? data
          : Buffer.isBuffer(data)
            ? new Uint8Array(data)
            : JSON.stringify(data),
    }),
  );
  return {
    status: res.status,
    cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
    value: res.headers.get("content-type")?.includes("json")
      ? await res.json()
      : Buffer.from(await res.arrayBuffer()),
  };
}
async function login(id: string, mfa = false) {
  const code = mfa
    ? (await tx((db) => operate(db, { action: "MFA", id })))?.code
    : undefined;
  const r = await req("login", "", {
    id,
    password: demoPassword(id),
    mfa: code,
  });
  assert.equal(r.status, 200);
  return r.cookie;
}
before(async () => {
  [sec, director, paper, control, other, pic, manager] = await Promise.all([
    login("SECRETARY-A"),
    login("DIRECTOR-A", true),
    login("RECORDER-A", true),
    login("CONTROL-A", true),
    login("DIRECTOR-B", true),
    login("PIC-A"),
    login("MANAGER-A"),
  ]);
});
after(async () => {
  await pool().end();
});
type Case = {
  path: string;
  revision: string;
  bookHash: string;
  proposal: string;
};
const command = (c: Case, user: string, action: string, extra: object = {}) =>
  req(c.path + "/review", user, {
    revision: c.revision,
    bookHash: c.bookHash,
    action,
    ...extra,
  });
const open = (c: Case, user: string) =>
  req(c.path + "/book", user, { revision: c.revision });
async function create(
  sample = 0,
  prior?: Case,
  integrated = false,
  uploader = pic,
): Promise<Case> {
  const id = randomUUID();
  let input;
  if (integrated) {
    const body = { ...source, sourceRecordId: id, rootSourceRecordId: id };
    input = await req("v1/integrations/proposals", "", body, id, {
      authorization: "Bearer " + token,
      ...signedHeaders(id, JSON.stringify(body)),
    });
  } else {
    const form = new FormData();
    form.set(
      "fields",
      JSON.stringify({
        id,
        version: 0,
        pic: "PIC-A",
        manager: "MANAGER-A",
        title: "Demo G3",
        number: "G3",
        category: "Demo",
        evidence: "E-1",
        correction: prior
          ? { proposal: prior.proposal, revision: prior.revision }
          : undefined,
      }),
    );
    const f = (await allSamples())[sample];
    form.append(
      "files",
      new Blob([new Uint8Array(f.data)], { type: f.mime }),
      f.name,
    );
    assert.equal((await req("drafts", uploader, form)).status, 200);
    input = await req("submit", uploader, { id, version: 1 }, id);
  }
  assert.equal(input.status, 201);
  const { datProposalId: proposal, revisionId: revision } = input.value;
  const path = "proposals/" + proposal;
  assert.equal(
    (await req(path + "/receive", sec, { revision, confirmed: true })).status,
    200,
  );
  const pdf = await req(path + "/book", sec, { revision });
  assert.equal(pdf.status, 200);
  const bookHash = digest(pdf.value);
  assert.equal(
    (await req(path + "/verify", sec, { revision, bookHash, confirmed: true }))
      .status,
    200,
  );
  return { path, proposal, revision, bookHash };
}
async function forward(
  c: Case,
  print = false,
  version = 0,
  aiStatus = "READY",
) {
  if (print)
    assert.equal(
      (await command(c, sec, "PRINTED", { confirmed: true })).status,
      200,
    );
  const r = await command(c, sec, "FORWARD", {
    confirmed: true,
    version,
    aiStatus,
  });
  assert.equal(r.status, 200, JSON.stringify(r.value));
  assert.equal((await open(c, director)).status, 200);
  if (print) assert.equal((await open(c, paper)).status, 200);
}
const approve = {
  confirmed: true,
  method: "ELECTRONIC",
  outcome: "APPROVED",
  version: 0,
};
const returned = { ...approve, method: "PAPER", returned: true };
async function count(table: string, c: Case) {
  return (
    await pool().query("SELECT * FROM " + table + " WHERE revision=$1", [
      c.revision,
    ])
  ).rowCount;
}

export {
  type Case,
  req,
  login,
  sec,
  director,
  paper,
  control,
  other,
  pic,
  manager,
  command,
  open,
  create,
  forward,
  approve,
  returned,
  count,
};
