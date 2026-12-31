import { recordTemplate, templateId } from "./template-use.ts";
import { activeTools, playbook, signing } from "./tool-policy.ts";
import { expire, openCount } from "./questions.ts";
import { validInk, type Evidence } from "./review-tools.ts";
import { attachmentChanges, type AttachmentFile } from "./comparison.ts";
import { anchor, lineAnchor } from "./highlights.ts";
import { plan } from "./policy.ts";
import { z } from "zod";
import { maxText, maxLines, palette } from "./annotations.ts";
import { activeRules, applyRules } from "./sop.ts";
import { type DB, digest, standalone } from "./db.ts";
import { type Actor, check, uuid, assignment } from "./intake.ts";
import { reviewSettings } from "./v2-settings.ts";
import { previousBook, resolveBook } from "./book.ts";
import { analyze, answer, raster } from "./assistance.ts";
import { inspect } from "./fixtures.ts";

const base = { revision: uuid, bookHash: z.string().regex(/^[a-f0-9]{64}$/) };
const confirm = { ...base, confirmed: z.literal(true) };
const page = z.int().positive();
const unit = z.number().min(0).max(1);
const color = z.union([
  z.enum(paletteKeys()),
  z.string().regex(/^#[a-f0-9]{6}$/i),
]);
function paletteKeys() {
  return Object.keys(palette) as (keyof typeof palette)[];
}
const points = z.array(z.tuple([unit, unit]));
const mark = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.enum(["PEN", "SIGN", "HIGHLIGHT", "STRIKE", "AI"]),
    color,
    page,
    points: points.min(2).max(400),
    quote: z.string().max(300).optional(),
  }),
  z.strictObject({
    kind: z.enum(["RECT", "ELLIPSE"]),
    color,
    page,
    points: points
      .length(2)
      .refine(
        (p) => p.length === 2 && p[0][0] !== p[1][0] && p[0][1] !== p[1][1],
      ),
  }),
  z.strictObject({
    kind: z.literal("TEXT"),
    color,
    page,
    points: points.length(1),
    text: z
      .string()
      .max(maxText)
      .refine(
        (s) =>
          !!s.trim() && !s.includes("\r") && s.split("\n").length <= maxLines,
      ),
    bold: z.boolean(),
    italic: z.boolean(),
    underline: z.boolean(),
    strike: z.boolean(),
    align: z.enum(["left", "center", "right", "justify"]),
    list: z.enum(["none", "bullet", "number"]),
    background: color.nullable(),
  }),
]);
export type Mark = z.infer<typeof mark>;
const command = z.discriminatedUnion("action", [
  z.strictObject({ ...base, action: z.enum(["OPEN", "FINAL", "RETRY_STAMP"]) }),
  z.strictObject({ ...base, action: z.literal("PAGE"), page }),
  z.strictObject({
    ...base,
    action: z.literal("ORIGINAL_PAGE"),
    page,
    previousHash: base.bookHash,
  }),
  z.strictObject({ ...confirm, action: z.enum(["RECEIVED", "PRINTED"]) }),
  z.strictObject({
    ...confirm,
    action: z.literal("FORWARD"),
    policyVersion: z.string().max(64).optional(),
    aiStatus: z.enum(["READY", "UNAVAILABLE"]),
    version: z.int().nonnegative(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("ASK"),
    question: z.string().trim().min(1).max(300),
    page: page.optional(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("SAVE"),
    version: z.int().nonnegative(),
    marks: z.array(mark).max(60),
    note: z.string().trim().max(1500),
  }),
  z.strictObject({
    ...confirm,
    action: z.literal("DECIDE"),
    template: templateId,
    signingVersion: z.string().max(20).optional(),
    ink: z
      .array(
        z
          .array(z.tuple([unit, unit]))
          .min(2)
          .max(400),
      )
      .max(16)
      .optional(),
    policyVersion: z.string().max(64).optional(),
    version: z.int().nonnegative(),
    method: z.enum(["PAPER", "ELECTRONIC"]),
    outcome: z.enum(["APPROVED", "REJECTED", "REVISION_REQUIRED"]),
    reason: z.string().trim().max(500).default(""),
    returned: z.literal(true).optional(),
    scan: z.string().min(1).max(2800000).optional(),
  }),
  z.strictObject({
    ...confirm,
    action: z.literal("REVOKE"),
    reason: z.string().trim().min(1).max(500),
  }),
]);

export async function review(db: DB, user: Actor, id: string, input: unknown) {
  const cmd = command.parse(input);
  const { revision, bookHash } = cmd;
  const { book, p } = await resolveBook(db, user, id, revision, false);
  check(book.hash === bookHash, 409, "Buka ulang buku yang berlaku.");
  const key = [revision, user.id, bookHash];
  check(
    (
      await db.query(
        "SELECT 1 FROM book_access WHERE revision=$1 AND actor=$2 AND book_hash=$3",
        key,
      )
    ).rowCount,
    409,
    "Buka buku terlebih dahulu.",
  );
  const verified = p.history.some(
    (h: { book_hash: string; event: string }) =>
      h.event === "VERIFIED" && h.book_hash === book.hash,
  );
  check(
    verified ||
      (user.role === "SECRETARY" &&
        !p.forwarded &&
        ["OPEN", "PAGE", "ORIGINAL_PAGE", "SAVE", "ASK"].includes(cmd.action)),
    409,
    "Verifikasi buku terlebih dahulu.",
  );
  const data = (
    await db.query(
      `SELECT r.predecessor,c.secretary,c.ai_status,c.manifest_hash,c.forwarded_at,
 EXISTS(SELECT FROM review_events e WHERE e.revision=r.id AND e.event='DECIDED' AND e.payload->>'signed'='true') signed,
 d.id,d.actor,d.outcome,d.method,d.reason,d.scan_hash,d.decided_at,
 a.token,a.hash final_hash,v.revoked_at,v.reason revocation_reason,
 EXISTS(SELECT FROM simulated_ack WHERE revision=r.id) simulated
 FROM revisions r LEFT JOIN review_cases c ON c.revision=r.id
 LEFT JOIN director_decisions d ON d.revision=r.id
 LEFT JOIN approval_artifacts a ON a.revision=r.id
 LEFT JOIN approval_revocations v ON v.revision=r.id WHERE r.id=$1`,
      [revision],
    )
  ).rows[0];
  check(!data.simulated, 409, "Siklus ini sudah ditutup melalui simulasi G2.");
  const secretary = user.role === "SECRETARY",
    director = user.role === "DIRECTOR",
    recorder = user.role === "RECORDER";
  const forwarded = !!data.forwarded_at;
  const manifestHash = digest(JSON.stringify(book.manifest));
  check(
    !forwarded || data.manifest_hash === manifestHash,
    422,
    "Manifest tidak cocok.",
  );
  const log = (event: string, payload: object = {}) =>
    db.query(
      "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
      [revision, user.id, user.role, event, payload],
    );
  if (cmd.action === "ORIGINAL_PAGE") {
    check((await reviewSettings(db, user)).flags.workspace);
    const old = await previousBook(db, user, revision, cmd.previousHash);
    check(cmd.page <= old.pages, 400, "Halaman tidak tersedia");
    await log("ORIGINAL_PAGE", {
      page: cmd.page,
      previousHash: old.hash,
      bookHash,
    });
    return {
      kind: "png" as const,
      bytes: await raster(old.pdf, cmd.page, 1800),
    };
  }
  if (cmd.action === "PAGE") {
    check(cmd.page <= book.pages, 400, "Halaman tidak tersedia");
    return {
      kind: "png" as const,
      bytes: await raster(book.pdf, cmd.page, 1800),
    };
  }
  if (cmd.action === "FINAL") {
    check(
      data.token && !data.revoked_at,
      409,
      "Bukti belum tersedia atau sudah dicabut.",
    );
    const { pdf } = (
      await db.query("SELECT pdf FROM approval_artifacts WHERE revision=$1", [
        revision,
      ])
    ).rows[0];
    check(digest(pdf) === data.final_hash, 422, "Bukti tidak utuh");
    return { kind: "pdf" as const, bytes: pdf as Buffer };
  }
  if (cmd.action === "REVOKE") {
    check(user.role === "CONTROL");
    check(
      data.outcome === "APPROVED" && !data.revoked_at,
      409,
      "Bukti tidak aktif",
    );
    await db.query("SELECT 1 FROM stamp_jobs WHERE revision=$1 FOR UPDATE", [
      revision,
    ]);
    await db.query(
      "INSERT INTO approval_revocations(revision,actor,reason) VALUES($1,$2,$3)",
      [revision, user.id, cmd.reason],
    );
    await log("REVOKED", { reason: cmd.reason });
    return { kind: "json" as const, value: { revoked: true } };
  }
  if (cmd.action === "RETRY_STAMP") {
    check(secretary);
    check(
      data.outcome === "APPROVED" && !data.revoked_at,
      409,
      "Tidak ada stempel tertunda",
    );
    await log("STAMP_REQUEST");
    return { kind: "stamp" as const, revision };
  }
  const layers = (
    await db.query(
      `SELECT DISTINCT ON (l.actor) l.actor,coalesce((SELECT e.role FROM review_events e WHERE e.revision=l.revision AND e.actor=l.actor AND e.event='DRAFT' ORDER BY e.id DESC LIMIT 1),u.role) role,l.version,l.note,l.marks,l.created_at
   FROM review_layers l JOIN users u ON u.id=l.actor WHERE l.revision=$1 ORDER BY l.actor,l.version DESC`,
      [revision],
    )
  ).rows;
  const version = layers.find((l) => l.actor === user.id)?.version ?? 0;
  const visible = layers.filter(
    (l) =>
      l.actor === user.id ||
      (l.role === "SECRETARY" &&
        forwarded &&
        l.actor === data.secretary &&
        user.role !== "CONTROL"),
  );
  const actions = (
    await db.query(
      "SELECT event,actor,occurred_at FROM review_events WHERE revision=$1 AND event IN ('RECEIVED','PRINTED','FORWARDED','DECIDED','REVOKED') ORDER BY id",
      [revision],
    )
  ).rows;
  const has = (event: string) => actions.some((a) => a.event === event);
  const json = (value: object) => ({ kind: "json" as const, value });
  const policyVersion = (rules: { id: string; version: number }[]) =>
    digest(JSON.stringify(rules.map((r) => [r.id, r.version])));
  const analysis = async () => {
    // A previous PDF and the text extracted from it share the same access rule.
    const predecessor =
      director && data.predecessor
        ? ((await previousBook(db, user, revision))?.revision ?? null)
        : data.predecessor;
    const ai = await analyze(db, { revision, ...book }, predecessor);
    if (!standalone) return ai;
    const rules = await activeRules(db, p.dept, p.category);
    return { ...applyRules(ai, rules), policyVersion: policyVersion(rules) };
  };
  if (
    standalone &&
    (cmd.action === "FORWARD" || (cmd.action === "DECIDE" && director))
  ) {
    await db.query("SELECT pg_advisory_xact_lock_shared(321012)");
    check(
      cmd.policyVersion ===
        policyVersion(await activeRules(db, p.dept, p.category)),
      409,
      "SOP berubah. Buka kembali buku untuk memeriksa aturan terbaru.",
    );
  }
  const editable =
    !data.id && ((secretary && !forwarded) || (director && forwarded));
  switch (cmd.action) {
    case "OPEN": {
      const ai = secretary || director ? await analysis() : null;
      const v2 = await reviewSettings(db, user);
      const tools = ai ? await activeTools(db, user) : null;
      const policy =
        tools && director && editable
          ? await signing(db, user, revision, bookHash, tools)
          : null;
      const checks =
        tools && ai
          ? await playbook(
              db,
              user,
              revision,
              bookHash,
              tools,
              p.category,
              p.files.map((f: { filename: string }) => f.filename),
              ai,
              !!data.id,
            )
          : null;
      const questions =
        tools && director && editable && tools.settings.questions
          ? {
              template: tools.settings.template,
              maxOpen: tools.settings.maxOpen,
              files: tools.settings.files,
              hours: tools.settings.hours,
            }
          : null;
      const original =
        v2.flags.workspace && data.predecessor
          ? await previousBook(db, user, revision)
          : null;
      const attachmentDiff = data.predecessor
        ? attachmentChanges(
            (
              await db.query<AttachmentFile>(
                "SELECT ordinal,filename,hash FROM files WHERE revision=$1 ORDER BY ordinal",
                [data.predecessor],
              )
            ).rows,
            p.files,
          )
        : [];
      // A saved highlight owns its location, even after a reviewer deletes it.
      // Only consult layers this viewer can see, never another Secretary's draft.
      if (ai?.suggestions.length && visible.length) {
        const { rows } = await db.query(
          `SELECT DISTINCT mark->>'page' AS page, mark#>>'{points,0,0}' AS x, mark#>>'{points,0,1}' AS y
             FROM review_layers l CROSS JOIN LATERAL jsonb_array_elements(l.marks) mark
            WHERE l.revision=$1 AND l.book_hash=$2 AND l.actor=ANY($3::text[]) AND mark->>'kind'='AI'`,
          [revision, bookHash, visible.map((l) => l.actor)],
        );
        const handled = new Set(
          rows.map((r) => anchor(Number(r.page), Number(r.x), Number(r.y))),
        );
        ai.suggestions = ai.suggestions.filter(
          (line) => !handled.has(lineAnchor(line)),
        );
      }
      const opened = (
        await db.query(
          "SELECT actor,first_requested_at FROM book_access WHERE revision=$1 ORDER BY first_requested_at",
          [revision],
        )
      ).rows;
      if (ai)
        await log("ANALYSIS", {
          settingsVersion: v2.version,
          playbookVersion: checks?.version,
          playbookFindings: checks?.findings.map((f) => ({
            rule: f.rule,
            warning: f.warning,
            page: f.line?.page,
          })),
          model: ai.model,
          status: ai.status,
          bookHash,
          suggestions: ai.suggestions,
          policyVersion: ai.policyVersion,
          rules: ai.findings?.map(({ id, version, count }) => ({
            id,
            version,
            count,
          })),
        });
      return json({
        signing: policy,
        checks,
        questions,
        threadCount: p.clarification_count,
        openCount: p.clarification_count ? await openCount(db, revision) : 0,
        original,
        attachmentDiff,
        v2,
        verified,
        data,
        actions,
        opened,
        layers: visible,
        version,
        editable,
        ai,
      });
    }
    case "RECEIVED":
    case "PRINTED":
      check(secretary);
      check(
        !data.id && (cmd.action === "RECEIVED" ? !forwarded : has("RECEIVED")),
        409,
        "Tahap tidak sesuai",
      );
      await log(cmd.action, { bookHash });
      return json({ ok: true });
    case "ASK": {
      check(secretary || director);
      const ai = await analysis();
      const response = await answer(
        db,
        user.dept,
        ai,
        cmd.question,
        cmd.page,
        (await reviewSettings(db, user)).flags.prompts,
      );
      await log("ASK", {
        model: ai.model,
        bookHash,
        questionDigest: digest(cmd.question),
        response,
      });
      return json({ ...response, revision, bookHash, model: ai.model });
    }
    case "SAVE": {
      check(secretary || director);
      check(
        editable && cmd.version === version,
        409,
        "Versi berubah atau anotasi sudah terkunci. Muat ulang.",
      );
      const ai = cmd.marks.some((m) => m.kind === "AI")
        ? await analysis()
        : null;
      for (const m of cmd.marks) {
        check(m.page <= book.pages, 422, "Halaman tidak ada");
        if (m.kind === "AI") {
          const line = ai?.lines.find(
            (l) =>
              l.page === m.page &&
              l.quote === m.quote &&
              m.points.length === 2 &&
              Math.abs(l.x - m.points[0][0]) < 0.0001 &&
              Math.abs(l.y - m.points[0][1]) < 0.0001 &&
              Math.abs(l.x + l.w - m.points[1][0]) < 0.0001 &&
              Math.abs(l.y + l.h - m.points[1][1]) < 0.0001,
          );
          check(line, 422, "Kutipan dan koordinat harus sesuai dengan buku.");
        } else
          check(
            !("quote" in m) || m.quote === undefined,
            400,
            "Kutipan hanya untuk saran AI.",
          );
      }
      await db.query(
        "INSERT INTO review_layers(revision,actor,book_hash,version,marks,note) VALUES($1,$2,$3,$4,$5,$6)",
        [...key, version + 1, JSON.stringify(cmd.marks), cmd.note],
      );
      await log("DRAFT", { version: version + 1, bookHash });
      return json({ version: version + 1 });
    }
    case "FORWARD": {
      check(secretary);
      check(
        !forwarded && version === cmd.version,
        409,
        "Buku berubah atau sudah diteruskan. Periksa versi terbaru.",
      );
      await assignment(db, user, p.pic, p.manager);
      const ai = await analysis();
      check(
        cmd.aiStatus === ai.status,
        409,
        "Status AI berubah. Periksa kembali.",
      );
      // Only older verified books can lack a receipt. Record the explicit
      // hand-off now, never on opening the book or with a backdated timestamp.
      if (!has("RECEIVED")) await log("RECEIVED");
      await db.query(
        "INSERT INTO review_cases(revision,secretary,book_hash,manifest_hash,ai_status) VALUES($1,$2,$3,$4,$5)",
        [...key, manifestHash, ai.status],
      );
      await log("FORWARDED", {
        bookHash,
        manifestHash,
        version,
        aiStatus: ai.status,
        policyVersion: ai.policyVersion,
      });
      return json({ forwarded: true });
    }
    case "DECIDE": {
      check(cmd.method === "PAPER" ? recorder : director);
      check(
        forwarded && !data.id && version === cmd.version,
        409,
        "Keputusan sudah ada atau versi berubah.",
      );
      check(
        cmd.method === "PAPER"
          ? cmd.returned && has("PRINTED")
          : !cmd.returned && !cmd.scan,
        409,
        "Periksa metode dan bukti cetak.",
      );
      let evidence: Evidence | undefined;
      if (director && cmd.outcome === "APPROVED") {
        const policy = await signing(
          db,
          user,
          revision,
          bookHash,
          await activeTools(db, user),
        );
        check(
          cmd.signingVersion === policy?.version,
          409,
          "Periksa kembali pengaturan tanda tangan dengan membuka ulang buku.",
        );
        if (policy) {
          const ink = cmd.ink ?? [];
          check(
            !ink.length || (policy.seal.pad && validInk(ink)),
            422,
            "Tanda tangan tidak valid.",
          );
          check(
            !policy.seal.required || validInk(ink),
            422,
            "Tanda tangan keputusan wajib diisi.",
          );
          evidence = { ...policy, ink };
        } else check(!cmd.ink, 400, "Pad tidak aktif.");
      } else
        check(
          !cmd.ink && !cmd.signingVersion,
          400,
          "Tanda tangan hanya untuk persetujuan elektronik.",
        );
      let scan: Buffer | undefined;
      if (cmd.scan) {
        scan = Buffer.from(cmd.scan, "base64");
        check(
          scan.length <= 2097152 &&
            scan.toString("base64") === cmd.scan &&
            (await inspect({
              name: "return.pdf",
              mime: "application/pdf",
              data: scan,
            })) === "CLEAN",
          422,
          "Gunakan PDF yang lolos pemeriksaan.",
        );
      }
      await db.query(
        "INSERT INTO director_decisions(revision,actor,book_hash,method,outcome,reason,scan,scan_hash,policy) VALUES($1,$2,$3,$4,$5,$6,$7,$8,(SELECT 'G4-'||version FROM revision_policies WHERE revision=$1))",
        [
          ...key,
          cmd.method,
          cmd.outcome,
          cmd.reason,
          scan,
          scan ? digest(scan) : null,
        ],
      );
      await recordTemplate(
        db,
        user,
        revision,
        cmd.outcome,
        cmd.template,
        cmd.reason,
      );
      await plan(db, revision);
      await db.query(
        "INSERT INTO secretary_alerts(revision,secretary) VALUES($1,$2)",
        [revision, data.secretary],
      );
      await log("DECIDED", {
        evidence,
        signed: !!evidence?.ink.length,
        version,
        method: cmd.method,
        outcome: cmd.outcome,
        policyVersion: cmd.policyVersion,
        bookHash,
      });
      await expire(db, user, revision);
      if (cmd.outcome === "APPROVED") {
        await db.query("INSERT INTO stamp_jobs(revision) VALUES($1)", [
          revision,
        ]);
        return { kind: "stamp" as const, revision };
      }
      return json({ outcome: cmd.outcome, released: false });
    }
  }
}
