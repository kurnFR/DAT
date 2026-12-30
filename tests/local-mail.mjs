// Only mounted in the isolated worker by deploy/standalone/test.
import assert from "node:assert/strict";
import { pool, tx, closePool, standalone } from "../lib/db.ts";
import { deliverLocalMail } from "../lib/local-mail.ts";
import { administer } from "../lib/standalone.ts";
assert.ok(standalone && process.env.DAT_DISPOSABLE === "standalone-test");
const read = async () =>
  (
    await pool().query(
      "SELECT *,extract(epoch from (next_at-clock_timestamp()))::int delay FROM mail_queue ORDER BY id",
    )
  ).rows;
try {
  const rows = await read();
  assert.equal(rows.length, 30);
  if (process.argv[2] === "offline") {
    assert.ok(rows.every((r) => r.state === "PENDING" && r.attempts === 0));
    const first = rows[0];
    for (const [i, delay] of [15, 60, null].entries()) {
      const status = delay ? "RETRY" : "FAILED";
      assert.deepEqual(await deliverLocalMail(), { ["MAIL_" + status]: 1 });
      const row = (await read())[0];
      assert.equal(row.state, status);
      assert.equal(row.attempts, i + 1);
      if (delay) {
        assert.ok(row.delay <= delay && row.delay > delay - 5);
        // Advance just this test delivery instead of sleeping through the backoff.
        await pool().query(
          "UPDATE mail_queue SET next_at=created_at-interval '1 minute' WHERE id=$1",
          [row.id],
        );
      } else assert.equal(row.next_at, null);
    }
    const cmd = { action: "RETRY_MAIL", id: first.message_key };
    const retry = (role) =>
      tx((db) => administer(db, { id: "ADMIN", role }, cmd));
    await assert.rejects(retry("PIC"), { status: 403 });
    await retry("ADMIN");
    await assert.rejects(retry("ADMIN"), { status: 409 });
    console.log("SMTP outage, backoff, failure and authorized requeue passed");
  } else {
    assert.equal(process.argv[2], "online");
    await Promise.all([deliverLocalMail(), deliverLocalMail()]);
    const jobs = await read();
    const captured = jobs.filter((j) => j.state === "CAPTURED");
    const skipped = jobs.filter((j) => j.state === "SUPPRESSED");
    console.log(
      "Mailbox totals",
      jobs.reduce((a, j) => {
        a[j.state] = (a[j.state] ?? 0) + 1;
        return a;
      }, {}),
    );
    assert.equal(captured.length, 18);
    assert.equal(skipped.length, 12);
    assert.ok(skipped.every((j) => j.event === "PUBLISHED" && !j.envelope));
    assert.equal(captured[0].attempts, 4);
    assert.deepEqual(await deliverLocalMail(), {});
    const get = async (path) => {
      const response = await fetch("http://mailbox:8025/api/v1/" + path, {
        signal: AbortSignal.timeout(5000),
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    const list = await get("messages?limit=50");
    assert.equal(list.total, 18);
    const expected = new Map(
      captured.map((j) => [j.message_key + "@dat.invalid", j.envelope]),
    );
    for (const row of list.messages) {
      const msg = await get("message/" + encodeURIComponent(row.ID));
      const key = msg.MessageID.replace(/[<>]/g, "");
      const envelope = expected.get(key);
      assert.ok(envelope);
      assert.equal(msg.To.length, 1);
      assert.equal(msg.To[0].Address, envelope.to);
      assert.match(envelope.to, /^test-[a-f0-9]{16}@example\.invalid$/);
      assert.equal(msg.From.Address, "dat@example.invalid");
      assert.equal(msg.Subject, envelope.subject);
      assert.equal(msg.Text.trim().replaceAll("\r", ""), envelope.text);
      assert.equal(
        envelope.text,
        "Ada pembaruan di ruang kerja Anda. Masuk ke DAT untuk memeriksanya.\n\nhttp://127.0.0.1:3210/",
      );
      assert.ok(!msg.Attachments?.length);
      expected.delete(key);
    }
    assert.equal(expected.size, 0);
    console.log(
      "Concurrent SMTP delivery, suppression and captured message content passed",
    );
  }
} finally {
  await closePool();
}
