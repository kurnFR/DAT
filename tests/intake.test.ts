import { existsSync as exists } from "node:fs";
import { sign } from "../lib/signatures.ts";
import { issuers, operate } from "../lib/identity.ts";
import { marker, scan } from "../lib/scanner.ts";
import { deliver } from "../lib/distribution.ts";
import { nextRevision } from "../scripts/source.mjs";
import { signedHeaders } from "../lib/signatures.ts";
import { PDFDocument } from "pdf-lib";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { demoPassword, config, pool, tx, digest } from "../lib/db.ts";
import { handle } from "../lib/http.ts";
import { fixtures } from "../lib/fixtures.ts";
import { source } from "../scripts/source.mjs";
import { preview, verify } from "../lib/book.ts";
import { download, submitSource, Problem, type Actor } from "../lib/intake.ts";

const cfg = config(),
  prefix = randomUUID();
const endpoint = "/v1/integrations/proposals";
const auth = { authorization: "Bearer " + cfg.token };
async function call(
  path: string,
  session = "",
  data?: unknown,
  key = "",
  extra: Record<string, string> = {},
) {
  const r = await handle(
    new Request(cfg.origin + "/api" + path, {
      method: data === undefined ? "GET" : "POST",
      headers: {
        cookie: session,
        origin: cfg.origin,
        "Idempotency-Key": key,
        ...(path === endpoint && extra.authorization
          ? signedHeaders(key, JSON.stringify(data))
          : {}),
        ...extra,
      },
      body: data instanceof FormData ? data : JSON.stringify(data),
    }),
  );
  return {
    status: r.status,
    headers: r.headers,
    cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "",
    value: r.headers.get("content-type")?.includes("json")
      ? await r.json()
      : Buffer.from(await r.arrayBuffer()),
  };
}
async function login(id: string) {
  const r = await call("/login", "", { id, password: demoPassword(id) });
  assert.equal(r.status, 200);
  return r.cookie;
}
let sec: string, pic: string, other: string, manager: string, colleague: string;
before(async () => {
  [sec, pic, other, manager, colleague] = await Promise.all(
    ["SECRETARY-A", "PIC-A", "SECRETARY-B", "MANAGER-A", "PIC2-A"].map(login),
  );
});
after(async () => {
  await pool().end();
});
const sample = (id: string) => ({
  ...source,
  sourceRecordId: id,
  rootSourceRecordId: id,
});
const fields = () => ({
  id: randomUUID(),
  version: 0,
  pic: "PIC-A",
  manager: "MANAGER-A",
  title: "Meja kerja",
  number: "G1-23",
  category: "Pengadaan",
  evidence: "E1 / E2",
});
async function form(
  body = fields(),
  files: Promise<import("../lib/fixtures.ts").Upload[]> = awaitSamples(),
) {
  const data = new FormData();
  data.set("fields", JSON.stringify(body));
  for (const f of await files)
    data.append(
      "files",
      new Blob([new Uint8Array(f.data)], { type: f.mime }),
      f.name,
    );
  return data;
}
async function awaitSamples() {
  return (await fixtures()).slice(0, 2);
}
test("health, authentication, CSRF, logout and disabled actions", async () => {
  assert.equal((await call("/health")).status, 200);
  assert.equal((await call("/inbox")).status, 401);
  assert.equal(
    (await call("/login", "", { id: "PIC-A", password: "wrong" })).status,
    401,
  );
  assert.equal(
    (await call("/logout", sec, {}, "", { origin: "https://invalid.example" }))
      .status,
    403,
  );
  const tmp = await login("PIC-B");
  assert.equal((await call("/logout", tmp, {})).status, 200);
  assert.equal((await call("/inbox", tmp)).status, 401);
  for (const path of ["/forward", "/release", "/decide"])
    assert.equal((await call(path, sec, {})).status, 404);
});
test("source checks credentials, chain, department, root and version", async () => {
  const s = sample(prefix);
  assert.equal((await call(endpoint, "", s, prefix)).status, 401);
  for (const input of [
    { ...s, approvalChain: s.approvalChain.slice(1) },
    { ...s, departmentCode: "B" },
    { ...s, documents: [] },
    { ...s, sourceRevision: 1 },
  ]) {
    assert.equal((await call(endpoint, "", input, prefix, auth)).status, 400);
  }
  assert.equal(
    (
      await call(
        endpoint,
        "",
        { ...s, rootSourceRecordId: "wrong" },
        prefix,
        auth,
      )
    ).status,
    409,
  );
});
test("concurrent source replay, changed payload, natural key conflict and frozen file", async () => {
  const data = sample(prefix);
  const results = await Promise.all(
    Array.from({ length: 8 }, () => call(endpoint, "", data, prefix, auth)),
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 200).length, 7);
  assert.equal(new Set(results.map((r) => r.value.datProposalId)).size, 1);
  assert.equal(
    (await call(endpoint, "", { ...data, title: "Changed" }, prefix, auth))
      .status,
    409,
  );
  assert.equal(
    (await call(endpoint, "", data, prefix + "-2", auth)).status,
    409,
  );
  const item = await call("/proposals/" + results[0].value.datProposalId, sec);
  assert.equal(item.value.history.length, 1);
  assert.equal(item.value.files.length, 2);
  await assert.rejects(
    pool().query("UPDATE files SET filename=$1 WHERE id=$2", [
      "new",
      item.value.files[0].id,
    ]),
    /Immutable/,
  );
});
test("forced rollback leaves no receipt, proposal, revision, file or audit orphan", async () => {
  const id = randomUUID();
  const actor: Actor = {
    id: "DEMO",
    name: "Demo",
    dept: "A",
    department: "Komersial",
    role: "SOURCE",
  };
  const counts = async () =>
    Promise.all(
      ["proposals", "revisions", "audit", "receipts", "files"].map(
        async (table) =>
          (await pool().query("SELECT count(*) FROM " + table)).rows[0].count,
      ),
    );
  const before = await counts();
  await assert.rejects(
    tx(async (db) => {
      await submitSource(db, actor, id, sample(id));
      throw Error("rollback proof");
    }),
    /rollback proof/,
  );
  assert.deepEqual(await counts(), before);
});
test("ordered uploads, repeat manual click, scope checks and separate verification", async () => {
  const f = fields();
  const saved = await call("/drafts", pic, await form(f));
  assert.equal(saved.status, 200);
  assert.equal((await call("/drafts", pic, await form(f))).status, 409);
  const payload = { id: f.id, version: 1 };
  assert.equal((await call("/submit", other, payload, f.id)).status, 404);
  const result = await Promise.all([
    call("/submit", pic, payload, f.id),
    call("/submit", pic, payload, f.id),
  ]);
  assert.deepEqual(result.map((r) => r.status).sort(), [200, 201]);
  assert.equal(
    (await call("/submit", pic, payload, f.id + "other")).status,
    409,
  );
  const id = result[0].value.datProposalId;
  const path = "/proposals/" + id;
  const p = (await call(path, sec)).value;
  assert.equal(p.verified, false);
  assert.deepEqual(
    p.files.map((f: { filename: string }) => f.filename),
    ["proposal.pdf", "lampiran.jpg"],
  );
  const file = "/files/" + p.files[0].id;
  assert.equal(digest((await call(file, sec)).value), p.files[0].hash);
  for (const user of [other, colleague]) {
    assert.equal((await call(path, user)).status, 404);
    assert.equal((await call(file, user)).status, 404);
    assert.ok(
      !(await call("/inbox", user)).value.items.some(
        (v: { id: string }) => v.id === id,
      ),
    );
  }
  const request = { revision: p.revision };
  const pathBook = path + "/book";
  assert.equal((await call(pathBook, other, request)).status, 404);
  for (const denied of [pic, manager, colleague])
    assert.equal((await call(pathBook, denied, request)).status, 403);
  assert.equal(
    (await call(pathBook, sec, { revision: randomUUID() })).status,
    409,
  );
  const fake = { confirmed: true, ...request, bookHash: "0".repeat(64) };
  assert.equal((await call(path + "/verify", sec, fake)).status, 409);
  const copies = await Promise.all(
    Array.from({ length: 5 }, () => call(pathBook, sec, request)),
  );
  const pdf = copies[0];
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.match(pdf.headers.get("cache-control")!, /no-store/);
  assert.equal(pdf.headers.get("x-book-ranges"), "[[1,1],[2,2]]");
  assert.equal((await PDFDocument.load(pdf.value)).getPageCount(), 2);
  const bookHash = digest(pdf.value);
  for (const copy of copies) {
    assert.equal(copy.headers.get("x-book-hash"), bookHash);
    assert.equal(digest(copy.value), bookHash);
  }
  assert.equal((await call(path + "/verify", sec, fake)).status, 409);
  const body = { confirmed: true, revision: p.revision, bookHash };
  assert.equal(
    (await call(path + "/verify", sec, { ...body, confirmed: false })).status,
    400,
  );
  assert.equal((await call(path, sec)).value.verified, false);
  assert.equal((await call(path + "/verify", pic, body)).status, 403);
  assert.equal(
    (await call(path + "/verify", sec, { ...body, revision: randomUUID() }))
      .status,
    409,
  );
  const confirmations = await Promise.all([
    call(path + "/verify", sec, body),
    call(path + "/verify", sec, body),
  ]);
  assert.deepEqual(
    confirmations.map((r) => r.status),
    [200, 200],
  );
  const verified = (await call(path, sec)).value;
  assert.equal(verified.verified, true);
  assert.equal(verified.received, true);
  assert.equal(verified.history.length, 2);
  assert.equal(verified.history[1].actor, "SECRETARY-A");
  assert.equal(verified.history[1].book_hash, bookHash);
  const data = (
    await pool().query("SELECT manifest FROM books WHERE revision=$1", [
      p.revision,
    ])
  ).rows;
  assert.equal(data.length, 1);
  assert.deepEqual(
    data[0].manifest.map((x: { hash: string }) => x.hash),
    p.files.map((x: { hash: string }) => x.hash),
  );
  for (const table of ["books", "book_inputs", "book_access"])
    await assert.rejects(
      pool().query("DELETE FROM " + table + " WHERE revision=$1", [p.revision]),
      /Immutable/,
    );
});
test("Secretary on behalf of PIC, evidence gate, draft updates and PNG", async () => {
  const f = { ...fields(), evidence: "" };
  const png = fixtures().then((fs) => fs.slice(2));
  assert.equal((await call("/drafts", sec, await form(f, png))).status, 200);
  assert.equal(
    (await call("/submit", sec, { id: f.id, version: 1 }, f.id)).status,
    422,
  );
  const update = await call(
    "/drafts",
    sec,
    await form({ ...f, version: 1, evidence: "ref" }, Promise.resolve([])),
  );
  assert.equal(update.value.version, 2);
  assert.equal(update.value.files.length, 1);
  const res = await call("/submit", sec, { id: f.id, version: 2 }, f.id);
  const p = (await call("/proposals/" + res.value.datProposalId, sec)).value;
  assert.equal(p.uploader, "SECRETARY-A");
  assert.equal(p.pic, "PIC-A");
  const path = "/proposals/" + res.value.datProposalId;
  const pdf = await call(path + "/book", sec, { revision: p.revision });
  assert.equal((await PDFDocument.load(pdf.value)).getPageCount(), 1);
  const v = await call(path + "/verify", sec, {
    revision: p.revision,
    confirmed: true,
    bookHash: digest(pdf.value),
  });
  assert.deepEqual(
    v.value.history.map((h: { event: string; actor: string }) => [
      h.event,
      h.actor,
    ]),
    [
      ["SUBMITTED", "SECRETARY-A"],
      ["VERIFIED", "SECRETARY-A"],
    ],
  );
  assert.equal(p.verified, false);
});
test("deny wrong role, assignment and impersonation", async () => {
  assert.equal((await call("/drafts", manager, await form())).status, 403);
  assert.equal((await call("/drafts", other, await form())).status, 403);
  assert.equal(
    (await call("/drafts", pic, await form({ ...fields(), pic: "PIC2-A" })))
      .status,
    403,
  );
  assert.equal(
    (
      await call(
        "/drafts",
        sec,
        await form({ ...fields(), manager: "MANAGER-B" }),
      )
    ).status,
    403,
  );
});
test("bad signatures, oversized uploads and quarantine block submission and downloads", async () => {
  const f = fields();
  const upload = (data: Buffer) =>
    form(
      f,
      Promise.resolve([{ name: "a.pdf", mime: "application/pdf", data }]),
    );
  assert.equal(
    (await call("/drafts", pic, await upload(Buffer.from("invalid")))).status,
    400,
  );
  assert.equal(
    (await call("/drafts", pic, await upload(Buffer.alloc(2097153)))).status,
    413,
  );
  const saved = await call(
    "/drafts",
    pic,
    await upload(Buffer.from("%PDF-1.7 synthetic unknown")),
  );
  assert.equal(saved.value.files[0].scan, "QUARANTINED");
  assert.equal(
    (await call("/files/" + saved.value.files[0].id, sec)).status,
    404,
  );
  assert.equal(
    (await call("/submit", pic, { id: f.id, version: 1 }, f.id)).status,
    422,
  );
});
test("distinct user secrets and current grants apply to live sessions", async () => {
  const wrong = await call("/login", "", {
    id: "PIC-B",
    password: demoPassword("PIC-A"),
  });
  assert.equal(wrong.status, 401);
  const cookie = await login("PIC-B");
  try {
    await pool().query("UPDATE users SET active=false WHERE id='PIC-B'");
    assert.equal((await call("/inbox", cookie)).status, 401);
  } finally {
    await pool().query("UPDATE users SET active=true WHERE id='PIC-B'");
  }
});

test("synthetic HTML and JPEG produce one scoped book with ordered source references", async () => {
  const id = randomUUID();
  const res = await call(endpoint, "", sample(id), id, auth);
  assert.equal(res.status, 201);
  const path = "/proposals/" + res.value.datProposalId;
  const revision = res.value.revisionId;
  const pdf = await call(path + "/book", sec, { revision });
  assert.equal(pdf.status, 200);
  assert.equal((await PDFDocument.load(pdf.value)).getPageCount(), 2);
  const row = (
    await pool().query("SELECT manifest FROM books WHERE revision=$1", [
      revision,
    ])
  ).rows[0];
  assert.deepEqual(
    row.manifest.map((x: { version_ref: string }) => x.version_ref),
    ["demo-9-html", "demo-9-jpg"],
  );
  const confirmation = {
    revision,
    confirmed: true,
    bookHash: digest(pdf.value),
  };
  // Simulate another authorized Secretary who has not retrieved this revision.
  await pool().query("UPDATE users SET dept='A' WHERE id='SECRETARY-B'");
  try {
    assert.equal(
      (await call(path + "/verify", other, confirmation)).status,
      409,
    );
    assert.equal((await call(path + "/book", other, { revision })).status, 200);
    assert.equal((await call(path + "/verify", sec, confirmation)).status, 200);
    assert.equal(
      (await call(path + "/verify", other, confirmation)).status,
      409,
    );
  } finally {
    await pool().query("UPDATE users SET dept='B' WHERE id='SECRETARY-B'");
  }
});

test("corrupt bytes, missing pages and reordered attachments fail before acceptance", async () => {
  for (const fault of ["corrupt", "first", "last", "metadata"]) {
    const f = fields();
    const saved = await call("/drafts", pic, await form(f));
    assert.equal(saved.status, 200);
    if (fault === "corrupt")
      await pool().query(
        "UPDATE files SET bytes='broken' WHERE draft_id=$1 AND ordinal=1",
        [f.id],
      );
    else if (fault === "metadata")
      await pool().query(
        "UPDATE files SET filename='other.pdf' WHERE draft_id=$1 AND ordinal=1",
        [f.id],
      );
    else
      await pool().query("DELETE FROM files WHERE draft_id=$1 AND ordinal=$2", [
        f.id,
        fault === "first" ? 1 : 2,
      ]);
    assert.equal(
      (await call("/submit", pic, { id: f.id, version: 1 }, f.id)).status,
      422,
    );
    assert.equal(
      (await pool().query("SELECT FROM revisions WHERE draft_id=$1", [f.id]))
        .rowCount,
      0,
    );
    // Correct the damaged draft with a new, fully scanned upload through the normal API.
    assert.equal(
      (await call("/drafts", pic, await form({ ...f, version: 1 }))).status,
      200,
    );
    const retry = await call("/submit", pic, { id: f.id, version: 2 }, f.id);
    assert.equal(retry.status, 201);
    const revision = retry.value.revisionId;
    await assert.rejects(
      pool().query(
        "INSERT INTO files(revision,ordinal,filename,mime,bytes,hash,scan) SELECT revision,3,filename,mime,bytes,hash,scan FROM files WHERE revision=$1 AND ordinal=1",
        [revision],
      ),
      /Sealed attachment list/,
    );
    assert.equal(
      (await pool().query("SELECT FROM books WHERE revision=$1", [revision]))
        .rowCount,
      0,
    );
    assert.equal(
      (
        await call("/proposals/" + retry.value.datProposalId + "/book", sec, {
          revision,
        })
      ).status,
      200,
    );
  }
});

test("legacy corrupt snapshot still blocks preview and verification without leaving test damage", async () => {
  const f = fields();
  assert.equal((await call("/drafts", pic, await form(f))).status, 200);
  const reviewer: Actor = {
    role: "SECRETARY",
    id: "SECRETARY-A",
    dept: "A",
    name: "Secretary",
    department: "Komersial",
  };
  await assert.rejects(
    tx(async (db) => {
      const proposal = randomUUID(),
        revision = randomUUID();
      await db.query(
        "INSERT INTO proposals(id,dept,channel,pic,manager,uploader,title,number,category) VALUES($1,'A','MANUAL','PIC-A','MANAGER-A','PIC-A','Demo','Test','Demo')",
        [proposal],
      );
      await db.query(
        "INSERT INTO revisions(id,proposal,draft_id,evidence) VALUES($1,$2,$3,'{}')",
        [revision, proposal, f.id],
      );
      await db.query("INSERT INTO revision_policies VALUES($1,1)", [revision]);
      await db.query(
        "UPDATE files SET bytes='broken',revision=$1,draft_id=NULL WHERE draft_id=$2",
        [revision, f.id],
      );
      await db.query(
        "INSERT INTO receipts VALUES('PIC-A','MANUAL',$1,'legacy',$2)",
        [f.id, revision],
      );
      await db.query(
        "INSERT INTO audit(revision,actor,role,event) VALUES($1,'PIC-A','PIC','SUBMITTED')",
        [revision],
      );
      const blocked = (e: unknown) => e instanceof Problem && e.status === 422;
      await assert.rejects(
        preview(db, reviewer, proposal, { revision }),
        blocked,
      );
      await assert.rejects(
        verify(db, reviewer, proposal, {
          revision,
          bookHash: "0".repeat(64),
          confirmed: true,
        }),
        blocked,
      );
      assert.equal(
        (await db.query("SELECT FROM books WHERE revision=$1", [revision]))
          .rowCount,
        0,
      );
      const file = (
        await db.query(
          "SELECT id FROM files WHERE revision=$1 ORDER BY ordinal",
          [revision],
        )
      ).rows[0];
      await assert.rejects(download(db, reviewer, file.id), blocked);
      throw Error("rollback legacy fixture");
    }),
    /rollback legacy fixture/,
  );
});

async function inspectAndVerify(path: string, revision: string) {
  const pdf = await call(path + "/book", sec, { revision });
  assert.equal(pdf.status, 200);
  const bookHash = digest(pdf.value);
  assert.equal(
    (await call(path + "/verify", sec, { revision, confirmed: true, bookHash }))
      .status,
    200,
  );
  return bookHash;
}
test("02C signed intake rejects expired or changed requests and records incomplete manifests for reconciliation", async () => {
  const key = randomUUID(),
    input = sample(key);
  for (const headers of [
    signedHeaders(key, JSON.stringify(input), "1700000000"),
    signedHeaders(key, JSON.stringify({ ...input, title: "different" })),
    {
      ...signedHeaders("another", JSON.stringify(input)),
      "Idempotency-Key": key,
    },
    { "X-DAT-Signature": "" },
  ]) {
    assert.equal(
      (await call(endpoint, "", input, key, { ...auth, ...headers })).status,
      401,
    );
  }
  for (const changed of [
    { sha256: "0".repeat(64) },
    { versionRef: "missing" },
  ]) {
    const bad = {
      ...input,
      documents: [input.documents[0], { ...input.documents[1], ...changed }],
    };
    const error = await call(endpoint, "", bad, key, auth);
    assert.equal(error.status, 422);
    assert.ok(error.value.incidentId);
    assert.equal((await call(endpoint, "", input, key, auth)).status, 409);
    await pool().query(
      "INSERT INTO reconciliation(incident,note) VALUES($1,'Fixture checked')",
      [error.value.incidentId],
    );
    assert.equal(
      (await pool().query("SELECT 1 FROM receipts WHERE key=$1", [key]))
        .rowCount,
      0,
    );
  }
  const ok = await call(endpoint, "", input, key, auth);
  assert.equal(ok.status, 201);
  assert.equal(
    (
      await call(
        endpoint,
        "",
        {
          ...input,
          documents: [
            input.documents[0],
            { ...input.documents[1], sha256: "0".repeat(64) },
          ],
        },
        key,
        auth,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await call(
        endpoint,
        "",
        { ...input, callbackUrl: "https://invalid.example" },
        key,
        auth,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call(endpoint, "", { ...input, sourceSystemId: "B" }, key, auth))
      .status,
    400,
  );
});

async function completeNegative(
  path: string,
  revision: string,
  bookHash: string,
  outcome: string,
) {
  const mfa = (
    await tx((db) => operate(db, { action: "MFA", id: "DIRECTOR-A" }))
  )?.code;
  const director = (
    await call("/login", "", {
      id: "DIRECTOR-A",
      password: demoPassword("DIRECTOR-A"),
      mfa,
    })
  ).cookie;
  const base = { revision, bookHash, version: 0, confirmed: true };
  assert.equal(
    (await call(path + "/receive", sec, { revision, confirmed: true })).status,
    200,
  );
  assert.equal(
    (
      await call(path + "/review", sec, {
        ...base,
        action: "FORWARD",
        aiStatus: "READY",
      })
    ).status,
    200,
  );
  assert.equal(
    (await call(path + "/book", director, { revision })).status,
    200,
  );
  assert.equal(
    (
      await call(path + "/review", director, {
        ...base,
        action: "DECIDE",
        method: "ELECTRONIC",
        outcome,
      })
    ).status,
    200,
  );
  const decisionId = (await call(path, sec)).value.distribution.decision_id;
  assert.equal(
    (
      await call(path + "/release", sec, {
        action: "RELEASE",
        confirmed: true,
        decisionId,
        revision,
        commandId: randomUUID(),
        reason: "Perbarui anggaran",
      })
    ).status,
    200,
  );
  const job = (await call(path, sec)).value.jobs.find(
    (j: { revision: string }) => j.revision === revision,
  );
  assert.equal(await deliver(job.id), "DELIVERED");
}
test("02C 9 → 35 → 48, ACK gate, stale/forked chains, fresh approvals, single inbox head and exact replay", async () => {
  const root = sample(prefix + "9");
  const first = await call(endpoint, "", root, root.sourceRecordId, auth);
  assert.equal(first.status, 201);
  const { datProposalId: id, revisionId: zero } = first.value;
  const path = "/proposals/" + id;
  const one = await nextRevision(root, id, prefix + "35", "Jumlah 13");
  const two = await nextRevision(one, id, prefix + "48", "Jumlah 14");
  const send = (d: typeof one | typeof two, key = d.sourceRecordId) =>
    call(endpoint, "", d, key, auth);
  assert.equal((await send(one)).status, 409);
  assert.equal((await call(path + "/release", sec, {})).status, 400);
  const oldHash = await inspectAndVerify(path, zero);
  assert.equal(
    (await call(path + "/correction", sec, { revision: zero, reason: "test" }))
      .status,
    409,
  );
  assert.equal((await send(one)).status, 409);
  await completeNegative(path, zero, oldHash, "REJECTED");
  for (const d of [
    two,
    { ...one, rootSourceRecordId: "fake" },
    { ...one, previousSourceRecordId: "fake" },
  ])
    assert.equal((await send(d)).status, 409);
  const stale = await send({ ...one, approvalChain: root.approvalChain });
  assert.equal(stale.status, 422);
  assert.equal((await send(one)).status, 409);
  assert.equal((await send(one, randomUUID())).status, 409);
  await pool().query(
    "INSERT INTO reconciliation(incident,note) VALUES($1,'Fresh approvals checked')",
    [stale.value.incidentId],
  );
  const sent = await send(one);
  assert.equal(sent.status, 201);
  const rev = sent.value.revisionId;
  assert.equal(
    (await call(path + "/book", sec, { revision: zero })).status,
    409,
  );
  assert.equal((await call(path, sec)).value.verified, false);
  const hash = await inspectAndVerify(path, rev);
  assert.notEqual(hash, oldHash);
  await completeNegative(path, rev, hash, "REVISION_REQUIRED");
  const fork = await nextRevision(one, id, prefix + "49", "Another");
  const attempts = await Promise.all([send(two), send(fork)]);
  assert.deepEqual(attempts.map((a) => a.status).sort(), [201, 409]);
  const winner = attempts.findIndex((a) => a.status === 201);
  const replay = await send(one);
  assert.equal(replay.status, 200);
  assert.equal(replay.value.revisionId, rev);
  const detail = (await call(path, sec)).value;
  assert.equal(detail.revision, attempts[winner].value.revisionId);
  assert.equal(detail.revision_no, 2);
  assert.deepEqual(
    detail.versions.map((v: { source_record: string }) => v.source_record),
    [
      root.sourceRecordId,
      one.sourceRecordId,
      [two, fork][winner].sourceRecordId,
    ],
  );
  assert.equal(detail.verified, false);
  assert.equal(
    (await call("/inbox", sec)).value.items.filter(
      (v: { id: string }) => v.id === id,
    ).length,
    1,
  );
  assert.equal((await call(path, other)).status, 404);
  assert.equal((await call(path + "/ack", sec, {})).status, 404);
});
test("A manual correction records one receipt without verifying or forwarding", async () => {
  const initial = fields();
  await call("/drafts", pic, await form(initial));
  const saved = await call(
    "/submit",
    pic,
    { id: initial.id, version: 1 },
    initial.id,
  );
  const { revisionId: revision, datProposalId: proposal } = saved.value;
  const path = "/proposals/" + proposal;
  assert.equal((await call(path, sec)).value.received, false);
  const request = { revision, reason: "Periksa lampiran" };
  assert.equal((await call(path + "/correction", pic, request)).status, 403);
  assert.equal((await call(path, sec)).value.received, false);
  for (let i = 0; i < 2; i++) {
    const result = await call(path + "/correction", sec, request);
    assert.equal(result.status, 200);
    assert.equal(result.value.received, true);
    assert.equal(result.value.verified, false);
    assert.equal(result.value.forwarded, false);
  }
});
test("02C correction preserves book and audit, supersedes stale verification and stays in revision zero", async () => {
  const initial = fields();
  await call("/drafts", pic, await form(initial));
  const saved = await call(
    "/submit",
    pic,
    { id: initial.id, version: 1 },
    initial.id,
  );
  const { revisionId: revision, datProposalId: proposal } = saved.value;
  const path = "/proposals/" + proposal;
  const hash = await inspectAndVerify(path, revision);
  const request = { revision, reason: "Lengkapi bukti" };
  assert.equal((await call(path + "/correction", pic, request)).status, 403);
  assert.equal((await call(path + "/correction", other, request)).status, 404);
  assert.equal(
    (await call(path + "/correction", sec, request)).value.verified,
    false,
  );
  assert.equal(
    (
      await call(path + "/verify", sec, {
        revision,
        bookHash: hash,
        confirmed: true,
      })
    ).status,
    409,
  );
  const d = {
    ...initial,
    id: randomUUID(),
    correction: { proposal, revision },
    evidence: "baru",
  };
  await call(
    "/drafts",
    pic,
    await form(
      d,
      fixtures().then((f) => f.slice(-1)),
    ),
  );
  const corrected = await call("/submit", pic, { id: d.id, version: 1 }, d.id);
  assert.equal(corrected.status, 201);
  assert.equal(corrected.value.datProposalId, proposal);
  const head = (await call(path, sec)).value;
  assert.equal(head.verified, false);
  assert.equal(head.revision_no, 0);
  assert.equal(head.snapshot_no, 1);
  assert.equal(head.versions[0].reason, request.reason);
  assert.equal((await call(path + "/book", sec, { revision })).status, 409);
  assert.equal(
    (
      await pool().query(
        "SELECT 1 FROM audit a JOIN books b ON b.revision=a.revision AND a.book_hash=b.hash WHERE a.revision=$1 AND b.hash=$2",
        [revision, hash],
      )
    ).rowCount,
    1,
  );
  assert.notEqual(await inspectAndVerify(path, head.revision), hash);
});

const operator = (input: unknown) => tx((db) => operate(db, input));
const profile = () => ({
  action: "SYNC",
  id: "U-" + randomUUID().slice(0, 12).toUpperCase(),
  dept: "A",
  name: "Demo sintetik",
  role: "PIC",
  manager: "MANAGER-A",
});
test("02D allowlisted sync, activation, lockout, reset, one-time MFA, revocation and hierarchy changes", async () => {
  const row = profile(),
    id = row.id;
  for (const bad of [
    { role: "DIRECTOR" },
    { role: "ADMIN" },
    { role: "SECRETARY" },
    { manager: "MANAGER-B" },
    { password: "test" },
    { password_hash: "test" },
  ])
    await assert.rejects(operator({ ...row, ...bad }));
  await operator(row);
  const password = randomUUID();
  const loginLocal = (pass: string, mfa?: string) =>
    call("/login", "", { id, password: pass, mfa });
  assert.equal((await loginLocal(password)).status, 401);
  const activate = await operator({ action: "ACTIVATE", id });
  const data = { id, purpose: "ACTIVATE", code: activate!.code, password };
  assert.equal((await call("/credential", "", data)).status, 200);
  assert.equal((await call("/credential", "", data)).status, 401);
  const first = await loginLocal(password);
  assert.equal(first.status, 200);
  for (let i = 0; i < 5; i++)
    assert.equal((await loginLocal("wrong")).status, 401);
  assert.equal((await loginLocal(password)).status, 401);
  const reset = await operator({ action: "RESET", id });
  assert.equal((await call("/inbox", first.cookie)).status, 401);
  const pass2 = randomUUID();
  const input = {
    ...data,
    purpose: "RESET",
    code: reset!.code,
    password: pass2,
  };
  const retry = await Promise.all([
    call("/credential", "", input),
    call("/credential", "", input),
  ]);
  assert.deepEqual(retry.map((r) => r.status).sort(), [200, 401]);
  assert.equal((await loginLocal(password)).status, 401);
  assert.equal((await loginLocal(pass2)).status, 200);
  await operator({ action: "POLICY", id, mfa: true });
  assert.equal((await loginLocal(pass2)).status, 401);
  const mfa = await operator({ action: "MFA", id });
  const good = await loginLocal(pass2, mfa!.code);
  assert.equal(good.status, 200);
  assert.equal((await loginLocal(pass2, mfa!.code)).status, 401);
  await operator({ ...row, dept: "B", manager: "MANAGER-B" });
  assert.equal((await call("/inbox", good.cookie)).status, 401);
  await operator({ action: "POLICY", id, mfa: false });
  const current = await loginLocal(pass2);
  assert.equal((await call("/inbox", current.cookie)).value.user.dept, "B");
  await operator({ action: "REVOKE", id });
  assert.equal((await call("/inbox", current.cookie)).status, 401);
  await operator({ action: "DISABLE", id });
  assert.equal((await loginLocal(pass2)).status, 401);
});
test("02D independent demo providers require signed, mapped, tenant-bound, single-use browser challenges", async () => {
  for (const provider of ["ENTRA", "SOURCE"] as const) {
    const sub = randomUUID();
    const enable = (enabled: boolean) =>
      operator({ action: "PROVIDER", provider, enabled });
    const begin = () => call("/federation/challenge", "", { provider });
    assert.equal((await begin()).status, 403);
    await enable(true);
    try {
      const challenge = await begin(),
        nonce = challenge.value.nonce;
      const iat = Math.floor(Date.now() / 1000);
      const complete = (
        patch: object = {},
        cookie = challenge.cookie,
        bad = false,
      ) => {
        const payload = JSON.stringify({
          iss: issuers[provider],
          sub,
          tenant: "demo-tenant",
          aud: "dat-local",
          mfa: true,
          nonce,
          iat,
          exp: iat + 110,
          ...patch,
        });
        return call("/federation/complete", cookie, {
          provider,
          payload,
          signature: bad ? "0".repeat(64) : sign(provider, payload),
        });
      };
      for (const patch of [
        { iss: "invalid" },
        { tenant: "wrong" },
        { aud: "wrong" },
        { exp: iat - 10 },
      ])
        assert.equal((await complete(patch)).status, 401);
      assert.equal((await complete({ email: "PIC-A" })).status, 400);
      assert.equal((await complete({}, "")).status, 401);
      assert.equal((await complete({}, challenge.cookie, true)).status, 401);
      assert.equal((await complete()).status, 401);
      const identity = profile();
      await operator(identity);
      const link = { action: "LINK", provider, subject: sub, id: identity.id };
      await operator(link);
      await assert.rejects(operator({ ...link, id: "SECRETARY-A" }));
      assert.equal((await complete()).status, 401);
      const fresh = await begin();
      const login = await complete({ nonce: fresh.value.nonce }, fresh.cookie);
      assert.equal(login.status, 200);
      assert.equal(
        (await complete({ nonce: fresh.value.nonce }, fresh.cookie)).status,
        401,
      );
      const state = await call("/inbox", login.cookie);
      assert.equal(state.value.user.id, identity.id);
      assert.equal(state.value.items.length, 0);
      await enable(false);
      assert.equal((await call("/inbox", login.cookie)).status, 401);
      assert.equal((await call("/inbox", sec)).status, 200);
    } finally {
      await enable(false);
    }
  }
});
test("02E isolated scan rejects test marker, invalid configuration and unavailable scanner", async () => {
  const mode = process.env.DAT_SCAN_MODE;
  try {
    const data = (await fixtures())[0].data;
    assert.equal(await scan(data), true);
    assert.equal(await scan(Buffer.concat([data, Buffer.from(marker)])), false);
    process.env.DAT_SCAN_MODE = "invalid";
    assert.equal(await scan(data), false);
    if (!process.env.CI) {
      process.env.DAT_SCAN_MODE = "clamav";
      if (!exists("/usr/bin/clamscan")) assert.equal(await scan(data), false);
    }
  } finally {
    if (mode === undefined) delete process.env.DAT_SCAN_MODE;
    else process.env.DAT_SCAN_MODE = mode;
  }
});

test("02E scanner failure blocks both channels and allows an exact retry without duplicate receipts", async () => {
  const mode = process.env.DAT_SCAN_MODE;
  const key = randomUUID(),
    data = sample(key);
  try {
    process.env.DAT_SCAN_MODE = "unavailable";
    const failed = await call(endpoint, "", data, key, auth);
    assert.equal(failed.status, 422);
    const draft = await call("/drafts", pic, await form());
    assert.equal(draft.value.files[0].scan, "QUARANTINED");
    assert.equal(
      (
        await call(
          "/submit",
          pic,
          { id: draft.value.id, version: 1 },
          draft.value.id,
        )
      ).status,
      422,
    );
  } finally {
    if (mode === undefined) delete process.env.DAT_SCAN_MODE;
    else process.env.DAT_SCAN_MODE = mode;
  }
  assert.equal((await call(endpoint, "", data, key, auth)).status, 201);
  assert.equal((await call(endpoint, "", data, key, auth)).status, 200);
});
test("02E timing sample for ten signed receipts, book builds and scoped inbox reads", async () => {
  const intake: number[] = [],
    books: number[] = [],
    reads: number[] = [];
  for (let i = 0; i < 10; i++) {
    const key = randomUUID(),
      data = sample(key),
      start = performance.now();
    const r = await call(endpoint, "", data, key, auth);
    assert.equal(r.status, 201);
    intake.push(performance.now() - start);
    const ready = performance.now();
    const pdf = await call(
      "/proposals/" + r.value.datProposalId + "/book",
      sec,
      { revision: r.value.revisionId },
    );
    assert.equal(pdf.status, 200);
    books.push(performance.now() - ready);
  }
  for (let i = 0; i < 10; i++)
    await Promise.all(
      Array.from({ length: 10 }, async () => {
        const start = performance.now();
        const r = await call("/inbox", sec);
        assert.equal(r.status, 200);
        reads.push(performance.now() - start);
      }),
    );
  for (const [name, times] of Object.entries({ intake, books, reads })) {
    times.sort((a, b) => a - b);
    console.log(
      "DAT sample",
      name,
      "n",
      times.length,
      "p95 ms",
      Math.ceil(times[Math.ceil(times.length * 0.95) - 1]),
    );
  }
});
