import { PDFDocument } from "pdf-lib";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { demoPassword, config, pool, tx, digest } from "../lib/db.ts";
import { handle } from "../lib/http.ts";
import { fixtures } from "../lib/fixtures.ts";
import { source } from "../scripts/source.mjs";
import { submitSource, type Actor } from "../lib/intake.ts";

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

test("corrupt bytes, missing first page or a late attachment block review without partial output", async () => {
  for (const fault of ["corrupt", "missing", "late"]) {
    const f = fields();
    assert.equal((await call("/drafts", pic, await form(f))).status, 200);
    if (fault === "corrupt")
      await pool().query(
        "UPDATE files SET bytes='broken' WHERE draft_id=$1 AND ordinal=1",
        [f.id],
      );
    if (fault === "missing")
      await pool().query("DELETE FROM files WHERE draft_id=$1 AND ordinal=1", [
        f.id,
      ]);
    const res = await call("/submit", pic, { id: f.id, version: 1 }, f.id);
    assert.equal(res.status, 201);
    const revision = res.value.revisionId;
    if (fault === "late")
      await pool().query(
        "INSERT INTO files(revision,ordinal,filename,mime,bytes,hash,scan) SELECT revision,3,filename,mime,bytes,hash,scan FROM files WHERE revision=$1 AND ordinal=1",
        [revision],
      );
    const path = "/proposals/" + res.value.datProposalId;
    assert.equal((await call(path + "/book", sec, { revision })).status, 422);
    assert.equal(
      (
        await call(path + "/verify", sec, {
          revision,
          confirmed: true,
          bookHash: "0".repeat(64),
        })
      ).status,
      422,
    );
    assert.equal(
      (await pool().query("SELECT 1 FROM books WHERE revision=$1", [revision]))
        .rowCount,
      0,
    );
    assert.equal((await call(path, sec)).value.verified, false);
  }
});
