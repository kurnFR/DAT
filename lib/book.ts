import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import sharp from "sharp";
import { raster } from "./doc-tools.ts";
import { standalone, type DB, digest } from "./db.ts";
import { inspect, documentPages } from "./fixtures.ts";
import { registeredFiles } from "./source-fixture.ts";
import { scan } from "./scanner.ts";
import {
  type Actor,
  current,
  assignment,
  recordReceipt,
  check,
  detail,
  uuid,
} from "./intake.ts";

type Part = {
  id: string;
  ordinal: number;
  filename: string;
  mime: string;
  bytes: Buffer;
  hash: string;
  scan: string;
  version_ref: string | null;
};
type Entry = Pick<Part, "id" | "ordinal" | "hash" | "version_ref"> & {
  first: number;
  last: number;
};
type Book = { pdf: Buffer; hash: string; pages: number; manifest: Entry[] };

function valid(value: unknown): asserts value {
  check(value, 422, "Dokumen tidak lengkap atau berubah. Verifikasi diblokir.");
}

async function inputs(db: DB, revision: string, channel: string, n: number) {
  // Serializes first opens and confirmations for the same immutable receipt.
  const seal = (
    await db.query(
      "SELECT file_ids FROM book_inputs WHERE revision=$1 FOR UPDATE",
      [revision],
    )
  ).rows[0];
  const parts = (
    await db.query<Part>(
      "SELECT * FROM files WHERE revision=$1 ORDER BY ordinal",
      [revision],
    )
  ).rows;
  valid(seal && parts.length > 0 && parts.length === seal.file_ids.length);
  if (channel === "SOURCE") valid(parts.length === 2);
  for (const [i, f] of parts.entries()) {
    valid(
      f.id === seal.file_ids[i] &&
        f.ordinal === i + 1 &&
        f.scan === "CLEAN" &&
        digest(f.bytes) === f.hash,
    );
    if (channel === "SOURCE") {
      const expected = (await registeredFiles(n))[i];
      valid(
        f.version_ref === expected.ref &&
          f.mime === expected.mime &&
          f.bytes.equals(expected.data) &&
          (await scan(f.bytes)),
      );
    } else {
      valid(
        f.version_ref === null &&
          (await inspect({ name: f.filename, mime: f.mime, data: f.bytes })) ===
            "CLEAN",
      );
    }
  }
  return parts;
}

async function assemble(revision: string, parts: Part[]): Promise<Book> {
  const doc = await PDFDocument.create();
  doc.setTitle(
    (standalone ? "DAT / Uji lokal / " : "DAT / Simulasi / ") + revision,
  );
  let total = 0;
  const manifest: Entry[] = [];
  for (const f of parts) {
    const first = doc.getPageCount() + 1;
    if (standalone) {
      // Flatten untrusted content. Only pixels from the approved input reach the book.
      const pages = await documentPages(f.bytes, f.mime);
      valid(pages > 0 && first - 1 + pages <= 100);
      for (let n = 1; n <= pages; n++) {
        const decoded =
          f.mime === "application/pdf" ? await raster(f.bytes, n) : f.bytes;
        const image = await sharp(decoded, { limitInputPixels: 16000000 })
          .rotate()
          .flatten({ background: "white" })
          .resize({
            width: 1400,
            height: 1400,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 90 })
          .toBuffer();
        total += image.length;
        valid(total <= 24000000);
        const jpg = await doc.embedJpg(new Uint8Array(image));
        const { width, height } = jpg.scaleToFit(595, 842);
        const page = doc.addPage([595, 842]);
        page.drawImage(jpg, {
          x: (595 - width) / 2,
          y: (842 - height) / 2,
          width,
          height,
        });
      }
    } else if (f.mime === "application/pdf") {
      const source = await PDFDocument.load(f.bytes);
      for (const page of await doc.copyPages(source, source.getPageIndices()))
        doc.addPage(page);
    } else if (f.mime === "text/html") {
      // Only the exact two-line fixture passes inputs(). Never execute markup or fetch URLs.
      const [, heading, line] = /^<h1>([^<]+)<\/h1><p>([^<]+)<\/p>$/.exec(
        f.bytes.toString(),
      )!;
      const page = doc.addPage([595, 842]);
      page.drawText(heading, { x: 50, y: 750, size: 21 });
      page.drawText(line, { x: 50, y: 706, size: 14 });
    } else {
      // pdf-lib reads the whole backing buffer. Isolate the exact PostgreSQL slice.
      const bytes = new Uint8Array(f.bytes);
      const img =
        f.mime === "image/jpeg"
          ? await doc.embedJpg(bytes)
          : await doc.embedPng(bytes);
      const page = doc.addPage([595, 842]);
      const { width, height } = img.scaleToFit(515, 762);
      page.drawImage(img, {
        x: (595 - width) / 2,
        y: (842 - height) / 2,
        width,
        height,
      });
    }
    const last = doc.getPageCount();
    valid(last >= first);
    manifest.push({
      id: f.id,
      ordinal: f.ordinal,
      hash: f.hash,
      version_ref: f.version_ref,
      first,
      last,
    });
  }
  const pdf = Buffer.from(await doc.save());
  return { pdf, hash: digest(pdf), pages: doc.getPageCount(), manifest };
}
export async function resolveBook(
  db: DB,
  user: Actor,
  id: string,
  revision: string,
  create: boolean,
) {
  check(["SECRETARY", "DIRECTOR", "RECORDER", "CONTROL"].includes(user.role));
  const head = await current(db, user, id, revision);
  check(!head.reason, 409, "Menunggu koreksi dokumen");
  const p = await detail(db, user, id);
  check(p.revision === revision, 409, "Periksa ulang revisi");
  const parts = await inputs(db, revision, p.channel, p.revision_no);
  let book = (
    await db.query<Book>(
      "SELECT pdf,hash,pages,manifest FROM books WHERE revision=$1",
      [revision],
    )
  ).rows[0];
  if (!book) {
    check(create, 409, "Buka buku sebelum verifikasi");
    book = await assemble(revision, parts);
    await db.query(
      "INSERT INTO books(revision,format_version,pdf,hash,pages,manifest) VALUES($1,1,$2,$3,$4,$5)",
      [
        revision,
        book.pdf,
        book.hash,
        book.pages,
        JSON.stringify(book.manifest),
      ],
    );
  }
  await verifyBook(book, parts);
  return { book, p };
}

async function verifyBook(book: Book, parts: Part[]) {
  valid(
    digest(book.pdf) === book.hash && book.manifest.length === parts.length,
  );
  let last = 0;
  for (const [i, f] of parts.entries()) {
    const e = book.manifest[i];
    valid(
      e.id === f.id &&
        e.ordinal === f.ordinal &&
        e.hash === f.hash &&
        e.version_ref === f.version_ref &&
        e.first === last + 1 &&
        e.last >= e.first,
    );
    last = e.last;
  }
  valid(
    last === book.pages &&
      (await PDFDocument.load(book.pdf)).getPageCount() === last,
  );
}

// Only after resolveBook has authorized the current revision. The client can
// pin a hash, never choose an arbitrary historical revision or proposal.
export async function previousBook(
  db: DB,
  user: Actor,
  currentRevision: string,
  expectedHash?: string,
) {
  const old = (
    await db.query(
      `SELECT b.revision,b.hash,b.pages,r.revision_no,r.snapshot_no,p.channel
 FROM revisions n JOIN proposals p ON p.id=n.proposal
 JOIN revisions r ON r.id=n.predecessor AND r.proposal=n.proposal
 JOIN books b ON b.revision=r.id
 WHERE n.id=$1 AND p.dept=$2 AND ($3='SECRETARY' OR ($3='DIRECTOR' AND
 EXISTS (SELECT FROM review_cases c WHERE c.revision=r.id AND c.book_hash=b.hash)))`,
      [currentRevision, user.dept, user.role],
    )
  ).rows[0];
  if (!expectedHash) return old ?? null;
  check(
    old && old.hash === expectedHash,
    403,
    "Versi pembanding tidak tersedia.",
  );
  const book = (
    await db.query<Book>(
      "SELECT pdf,hash,pages,manifest FROM books WHERE revision=$1 AND hash=$2",
      [old.revision, expectedHash],
    )
  ).rows[0];
  valid(book);
  await verifyBook(
    book,
    await inputs(db, old.revision, old.channel, old.revision_no),
  );
  return book;
}

export async function preview(db: DB, user: Actor, id: string, input: unknown) {
  const { revision } = z.strictObject({ revision: uuid }).parse(input);
  const { book } = await resolveBook(db, user, id, revision, true);
  const first = await db.query(
    "INSERT INTO book_access(revision,actor,book_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [revision, user.id, book.hash],
  );
  if (first.rowCount && user.role === "DIRECTOR")
    await db.query(
      "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,'DIRECTOR','BOOK_OPENED',$3)",
      [revision, user.id, { bookHash: book.hash }],
    );
  return book;
}

export async function verify(db: DB, user: Actor, id: string, input: unknown) {
  check(user.role === "SECRETARY");
  const { revision, bookHash } = z
    .strictObject({
      revision: uuid,
      bookHash: z.string().regex(/^[a-f0-9]{64}$/),
      confirmed: z.literal(true),
    })
    .parse(input);
  const { book, p } = await resolveBook(db, user, id, revision, false);
  check(!p.forwarded, 409, "Sudah diteruskan");
  await assignment(db, user, p.pic, p.manager);
  check(book.hash === bookHash, 409, "Buku berbeda. Buka kembali buku.");
  const args = [revision, user.id, bookHash];
  check(
    (
      await db.query(
        "SELECT 1 FROM book_access WHERE revision=$1 AND actor=$2 AND book_hash=$3",
        args,
      )
    ).rowCount,
    409,
    "Buka buku sebelum verifikasi",
  );
  await recordReceipt(db, user, revision);
  await db.query(
    "INSERT INTO audit(revision,actor,role,event,book_hash) VALUES($1,$2,'SECRETARY','VERIFIED',$3) ON CONFLICT DO NOTHING",
    args,
  );
  const result = await detail(db, user, id);
  check(
    result.history.some(
      (h: { event: string; actor: string; book_hash: string | null }) =>
        h.event === "VERIFIED" &&
        h.actor === user.id &&
        h.book_hash === bookHash,
    ),
    409,
    "Revisi sudah diverifikasi. Muat ulang.",
  );
  return result;
}
