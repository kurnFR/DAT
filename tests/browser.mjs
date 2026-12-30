import { signedHeaders } from "../lib/signatures.ts";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { source } from "../scripts/source.mjs";
import { randomUUID } from "node:crypto";
import { operate } from "../lib/identity.ts";
import { config, demoPassword, tx, pool } from "../lib/db.ts";

const { origin, token } = config();
const run = randomUUID().slice(0, 8);
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1"],
  { stdio: "inherit" },
);
let browser, page;
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Next.js server exited");
    if (
      await fetch(origin + "/api/health", { redirect: "error" })
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(500);
  }
  assert.equal(server.exitCode, null);
  assert.equal((await fetch(origin + "/api/health")).status, 200);
  await mkdir("test-results", { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1366, height: 820 },
  });
  page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  async function reviewBook(file) {
    const check = page.getByRole("checkbox", { name: /Saya sudah memeriksa/ });
    assert.equal(await btn("Konfirmasi penerimaan").count(), 0);
    await btn("Buka buku PDF").click();
    await page.locator(".folio img").waitFor({ timeout: 25000 });
    assert.ok(await btn("Verifikasi proposal").isDisabled());
    assert.equal(await btn("Teruskan ke Direktur").count(), 0);
    await btn("Perbesar").click();
    assert.match(await btn("Pas lebar").innerText(), /125/);
    await btn("Perkecil").click();
    await btn("Layar penuh").click();
    await btn("Keluar layar penuh").waitFor();
    if (file === "desktop") {
      const automatic = page.locator(".folio rect[data-automatic]");
      assert.equal(await automatic.count(), 1);
      await page.getByLabel(/Sorotan otomatis/).uncheck();
      assert.equal(await automatic.count(), 0);
      await btn("Sorotan berikutnya").click();
      await page.locator(".folio rect[data-focused]").waitFor();
      assert.equal(await page.locator(".mark-row").count(), 0);
      await btn("Stabilo").click();
      const box = await page.locator(".folio svg").boundingBox();
      await page.mouse.move(box.x + 55, box.y + 120);
      await page.mouse.down();
      await page.mouse.move(box.x + 200, box.y + 150);
      await page.mouse.up();
      await btn("Urungkan").click();
      await btn("Ulangi").click();
      assert.equal(
        await page.locator(".folio rect:not([data-automatic])").count(),
        1,
      );
    }
    await btn("Keluar layar penuh").click();
    if (file === "desktop") {
      await label("Catatan tinjauan").fill("Periksa kembali halaman pertama");
      await btn("Tutup").click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await page.locator(".record").getByText(title, { exact: true }).click();
      await btn("Buka buku PDF").click();
      await page.locator(".folio img").waitFor();
      assert.equal(
        await label("Catatan tinjauan").inputValue(),
        "Periksa kembali halaman pertama",
      );
      assert.equal(
        await page.locator(".folio rect:not([data-automatic])").count(),
        1,
      );
    }
    await fit();
    const saved = page.waitForEvent("download");
    await page.getByRole("link", { name: "Unduh buku PDF" }).click();
    const pdf = await saved;
    assert.match(pdf.suggestedFilename(), /-r0.pdf$/);
    await pdf.saveAs("test-results/" + file + ".pdf");
    await check.check();
  }
  const label = (name) => page.getByLabel(name, { exact: true });
  const signIn = async (id) => {
    await page.getByRole("combobox", { name: "Akun" }).selectOption(id);
    await label("Kata sandi").fill(demoPassword(id));
    if (id.startsWith("DIRECTOR-") || id.startsWith("RECORDER-")) {
      const { code } = await tx((db) => operate(db, { action: "MFA", id }));
      await page.getByText(/Kode MFA jika/).click();
      await label("Kode MFA").fill(code);
    }
    await btn("Masuk").click();
    await btn("Muat ulang").waitFor();
  };
  const fit = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
  const sourceBody = {
    ...source,
    sourceRecordId: run,
    rootSourceRecordId: run,
    proposalNumber: "KP-" + run,
  };
  for (const expected of [201, 200]) {
    const r = await context.request.post("/api/v1/integrations/proposals", {
      data: sourceBody,
      headers: {
        Authorization: "Bearer " + token,
        ...signedHeaders(run, JSON.stringify(sourceBody)),
      },
    });
    assert.equal(r.status(), expected, await r.text());
  }
  await page.goto("/");
  await signIn("PIC-A");
  await btn("Proposal baru").click();
  const title = "Perlengkapan ruang kerja " + run;
  await label("Judul proposal").fill(title);
  await label("Nomor proposal").fill("PR-" + run);
  await label("Referensi persetujuan awal").fill("E1 dan E2");
  const files = [];
  for (const [name, mimeType] of [
    ["lampiran.jpg", "image/jpeg"],
    ["proposal.pdf", "application/pdf"],
  ]) {
    const r = await context.request.get("/api/samples/" + name);
    assert.equal(r.status(), 200);
    files.push({ name, mimeType, buffer: await r.body() });
  }
  await page.locator("input[type=file]").setInputFiles(files);
  await btn("Naik").last().click();
  await btn("Simpan draf").click();
  await page.getByText("Draf tersimpan.").waitFor();
  await btn("Tutup").click();
  await page.getByRole("button", { name: /Draf saya/ }).click();
  await page.getByText(title).click();
  await page.getByText(/1. proposal.pdf/).waitFor();
  await btn("Kirim proposal").click();
  await page.getByText("Proposal berhasil dikirim ke kotak masuk.").waitFor();
  await btn("Keluar").click();
  await signIn("SECRETARY-A");
  await label("Cari proposal").fill(run);
  const rows = page.locator(".record");
  await rows.nth(1).waitFor();
  assert.equal(await rows.count(), 2);
  await label("Jalur masuk").selectOption("SOURCE");
  assert.equal(await rows.count(), 1);
  await label("Jalur masuk").selectOption("all");
  await page.getByText(title).click();
  const link = page.getByRole("link", { name: /proposal.pdf/ });
  const href = await link.getAttribute("href");
  const download = page.waitForEvent("download");
  await link.click();
  assert.equal((await download).suggestedFilename(), "proposal.pdf");
  await reviewBook("desktop");
  await page.getByText("Hal. 1 · proposal.pdf").waitFor();
  assert.equal(await btn("Cetak buku PDF").count(), 0);
  await btn("Verifikasi proposal").click();
  await page.getByText("Verifikasi Sekretaris tercatat.").waitFor();
  await btn("Teruskan ke Direktur").waitFor();
  await btn("Cetak buku PDF").waitFor();
  assert.equal(await btn("Konfirmasi sudah dicetak").count(), 0);
  if (await page.evaluate(() => navigator.pdfViewerEnabled)) {
    // Exercise the real review API, without sending a job to a printer.
    await page.waitForSelector(".print-book:enabled");
    await page.locator(".print-frame").evaluate((frame) => {
      if (frame.src !== document.querySelector(".viewer a[download]").href)
        throw Error("Print target differs from the assembled PDF");
      frame.contentWindow.print = () => {
        frame.dataset.calls = String(Number(frame.dataset.calls || 0) + 1);
      };
    });
    await btn("Cetak buku PDF").click();
    await btn("Cetak ulang buku PDF").click();
    assert.equal(
      await page.locator(".print-frame").getAttribute("data-calls"),
      "2",
    );
    await page.getByText("Jejak pemeriksaan").click();
    assert.equal(await page.getByText(/Cetak diminta/).count(), 1);
  } else {
    await btn("Cetak buku PDF").click();
    await page.getByText(/Aktifkan penampil PDF/).waitFor();
    assert.equal(await btn("Cetak ulang buku PDF").count(), 0);
  }
  await page.screenshot({ path: "test-results/secretary.png" });
  await page.getByText("Minta koreksi berkas").waitFor();
  await btn("Tutup").click();
  await page.locator(".record .done").first().waitFor();
  await fit();
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await fit();
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await page.getByText(title).click();
  await page.getByText("Diverifikasi oleh Nadia Sari").waitFor();
  await fit();
  await page.screenshot({ path: "test-results/detail.png", fullPage: true });
  await btn("Tutup").click();
  await btn("Keluar").click();
  await signIn("SECRETARY-B");
  await label("Cari proposal").fill(run);
  assert.equal(await rows.count(), 0);
  assert.equal((await context.request.get(href)).status(), 404);
  await btn("Proposal baru").click();
  await label("Judul proposal").fill("Simulasi lapangan " + run);
  await label("Nomor proposal").fill("B-" + run);
  await label("Referensi persetujuan awal").fill("E1 dan E2");
  await page.locator("input[type=file]").setInputFiles(files[1]);
  await fit();
  await btn("Kirim proposal").click();
  await page.getByText("Proposal berhasil dikirim ke kotak masuk.").waitFor();
  await page.getByText("Simulasi lapangan " + run).click();
  await page.getByText("Dikirim oleh Reza Putra").waitFor();
  await page.getByText("Citra Dewi", { exact: true }).first().waitFor();
  await reviewBook("mobile");
  await page.locator(".desk").screenshot({ path: "test-results/book.png" });
  await btn("Verifikasi proposal").click();
  await page.getByText("Verifikasi Sekretaris tercatat.").waitFor();
  await page.getByText("Minta koreksi berkas").click();
  await label("Alasan koreksi").fill("Tambahkan lampiran baru");
  await btn("Kirim permintaan koreksi").click();
  await page
    .getByText("Koreksi diminta. Verifikasi baru diperlukan.")
    .waitFor();
  await page.getByText("Simulasi lapangan " + run).click();
  await btn("Unggah koreksi").click();
  await label("Referensi persetujuan awal").fill("E3 dan E4");
  await page.locator("input[type=file]").setInputFiles(files);
  await btn("Kirim proposal").click();
  await page.getByText("Proposal berhasil dikirim ke kotak masuk.").waitFor();
  await page.getByText("Simulasi lapangan " + run).click();
  await page.getByText(/Revisi 0 · Versi 2/).waitFor();
  await fit();
  await reviewBook("corrected");
  await btn("Verifikasi proposal").click();
  await page.getByText("Verifikasi Sekretaris tercatat.").waitFor();
  await btn("Tutup").click();
  await btn("Dashboard").click();
  await page
    .locator(".subject-button")
    .filter({ hasText: "Simulasi lapangan " + run })
    .click();
  assert.equal(await page.locator(".child").count(), 2);
  await page
    .locator("th")
    .getByRole("button", { name: "Status", exact: true })
    .click();
  assert.equal(await page.locator(".child").count(), 2);
  await btn("Keluar").click();
  await page.setViewportSize({ width: 1366, height: 930 });
  await signIn("SECRETARY-A");
  async function desk() {
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.locator(".record").getByText(title, { exact: true }).click();
    await btn("Buka buku PDF").click();
    await page.locator(".folio img").waitFor({ timeout: 25000 });
    await fit();
  }
  await desk();
  await label("Tanya isi buku").fill("sorot 12 unit");
  await btn("Tanya asisten").click();
  await btn("Terapkan sorotan").click();
  await page.getByText("Draf tersimpan", { exact: true }).waitFor();
  const forward = btn("Teruskan ke Direktur");
  const prompt = page.getByRole("alertdialog", {
    name: "Teruskan ke Direktur?",
  });
  await forward.click();
  await prompt.waitFor();
  assert.equal(
    await btn("Tidak").evaluate((el) => el === document.activeElement),
    true,
  );
  await btn("Tidak").click();
  await prompt.waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => document.activeElement?.textContent === "Teruskan ke Direktur",
  );
  await forward.click();
  await prompt.waitFor();
  await page.keyboard.press("Escape");
  await prompt.waitFor({ state: "hidden" });
  await forward.click();
  await prompt.waitFor();
  // Simulate an inbox response that was authorized before logout but arrives afterwards.
  const delayed = Promise.withResolvers();
  const fetched = Promise.withResolvers();
  await page.route(
    "**/api/inbox",
    async (route) => {
      const response = await route.fetch();
      fetched.resolve();
      await delayed.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await prompt.getByRole("button", { name: "Ya", exact: true }).click();
  await page.getByText("Buku diteruskan ke Direktur.").waitFor();
  await fetched.promise;
  await btn("Keluar").click();
  const account = page.getByRole("combobox", { name: "Akun" });
  await account.waitFor();
  const late = page.waitForResponse(
    (response) => response.url() === origin + "/api/inbox",
  );
  delayed.resolve();
  await (await late).finished();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
      ),
  );
  assert.equal(
    await account.isVisible(),
    true,
    "Late inbox must not restore a logged-out Secretary",
  );
  await signIn("DIRECTOR-A");
  await desk();
  await btn("Paraf").click();
  const box = await page.locator(".folio svg").boundingBox();
  await page.mouse.move(box.x + 70, box.y + 210);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 190, { steps: 8 });
  await page.mouse.move(box.x + 170, box.y + 215, { steps: 6 });
  await page.mouse.up();
  await label("Catatan tinjauan").fill("Periksa jumlah dan lampiran");
  await btn("Tutup").click();
  await desk();
  assert.equal(
    await label("Catatan tinjauan").inputValue(),
    "Periksa jumlah dan lampiran",
  );
  assert.equal(await page.locator(".folio polyline").count(), 1);
  await page.screenshot({ path: "test-results/director.png" });
  await btn("Tolak").click();
  await btn("Batal").click();
  await page.setViewportSize({ width: 375, height: 812 });
  await fit();
  await page.screenshot({ path: "test-results/director-phone.png" });
  await btn("Setujui").click();
  await btn("Konfirmasi keputusan").click();
  await page.getByText("Keputusan tercatat. Hasil belum dirilis.").waitFor();
  await page
    .locator(".record")
    .filter({ hasText: title })
    .getByText("Disetujui · belum dirilis", { exact: true })
    .waitFor();
  await desk();
  const saved = page.waitForEvent("download");
  await btn("Unduh PDF final").click();
  await (await saved).saveAs("test-results/stamped.pdf");
  await label("Periksa PDF final").setInputFiles("test-results/stamped.pdf");
  await page.getByText(/Dokumen cocok/).waitFor();
  await fit();
  await btn("Tutup").click();
  await btn("Keluar").click();
  await signIn("SECRETARY-A");
  const selectCase = () =>
    page.locator(".record").getByText(title, { exact: true }).click();
  await selectCase();
  await btn("Pasang Hold").click();
  await label("Alasan tindakan (wajib)").fill("Cek final");
  await btn("Konfirmasi Hold").click();
  await page.getByText("Hold tercatat.").waitFor();
  await selectCase();
  await page.getByText(/Hold aktif/).waitFor();
  await btn("Rilis hasil").click();
  await btn("Batal").click();
  await btn("Rilis hasil").click();
  await fit();
  await page.screenshot({ path: "test-results/release.png" });
  await btn("Konfirmasi rilis").click();
  await page.getByText("Hasil tersedia untuk PIC dan Manajer.").waitFor();
  await btn("Keluar").click();
  for (const account of ["PIC-A", "MANAGER-A"]) {
    await signIn(account);
    await selectCase();
    await fit();
    const file = page.waitForEvent("download");
    await page.getByRole("link", { name: "Unduh hasil persetujuan" }).click();
    const { readFile } = await import("node:fs/promises");
    assert.deepEqual(
      await readFile(await (await file).path()),
      await readFile("test-results/stamped.pdf"),
    );
    await page.screenshot({ path: "test-results/result.png" });
    await btn("Tutup").click();
    await btn("Keluar").click();
  }
  await page.setViewportSize({ width: 1366, height: 940 });
  await signIn("SECRETARY-A");
  await btn("Dashboard").click();
  await page.getByText(/^Langsung · /).waitFor();
  await fit();
  await page.screenshot({ path: "test-results/dashboard.png" });
  const liveId = randomUUID();
  const incoming = {
    ...sourceBody,
    sourceRecordId: liveId,
    rootSourceRecordId: liveId,
    title: "Pembaruan " + run,
  };
  const started = Date.now();
  const posted = await context.request.post("/api/v1/integrations/proposals", {
    data: incoming,
    headers: {
      Authorization: "Bearer " + token,
      ...signedHeaders(liveId, JSON.stringify(incoming)),
    },
  });
  assert.equal(posted.status(), 201);
  await page
    .locator(".monitor")
    .getByText(incoming.title, { exact: false })
    .first()
    .waitFor({ timeout: 12000 });
  console.log("DAT synthetic submit to visible ms", Date.now() - started);
  await label("Cari di monitoring").fill(title);
  const parent = page.locator(".subject-button").filter({ hasText: title });
  await parent.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(".child").count(), 1);
  for (const name of ["Proposal", "Jalur", "PIC", "Dikirim", "Status", "SLA"]) {
    await page.locator("th").getByRole("button", { name, exact: true }).click();
    assert.equal(await page.locator(".child").count(), 1);
  }
  await btn("Tepat waktu").click();
  await parent.waitFor();
  await btn("Semua").click();
  const json = page.waitForEvent("download");
  await btn("Ekspor JSON").click();
  const { readFile } = await import("node:fs/promises");
  const result = JSON.parse(await readFile(await (await json).path(), "utf8"));
  assert.ok(result.rows.some((r) => r.title === title && r.completed));
  await page.setViewportSize({ width: 375, height: 812 });
  await fit();
  await page.screenshot({
    path: "test-results/dashboard-phone.png",
    fullPage: true,
  });
  await page.locator(".action-toggle").first().click();
  await btn("Buka").click();
  await btn("Tutup").click();
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  for (const name of [
    "Midnight",
    "Ocean",
    "Emerald",
    "Minimal",
    "Corporate",
    "Violet",
  ]) {
    await btn("Tampilan").click();
    await btn(name).click();
    await label("Kecerahan").selectOption("system");
    await label("Kerapatan").selectOption("compact");
    await btn("Simpan tampilan").click();
    await page
      .locator('html[data-theme="' + name + '"][data-dark=true]')
      .waitFor();
  }
  assert.equal(
    await page
      .locator(".kpis b")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await fit();
  await page.screenshot({ path: "test-results/dashboard-dark.png" });
  await btn("Keluar").click();
  await signIn("SECRETARY-A");
  await page.locator("html[data-theme=Violet]").waitFor();
  await btn("Dashboard").click();
  await page.getByText(/^Langsung · /).waitFor();
  await tx((db) => operate(db, { action: "REVOKE", id: "SECRETARY-A" }));
  await page.getByRole("combobox", { name: "Akun" }).waitFor();
  assert.equal(await page.locator(".monitor").count(), 0);
  await page.addInitScript(() => {
    window.EventSource = undefined;
  });
  await page.reload();
  await signIn("PIC-A");
  await btn("Dashboard").click();
  await page.getByText(/^Pembaruan berkala · /).waitFor();
  // A second tab shares the cookie but has no live stream. Do not leave its
  // previously authorized inbox visible after logout or a subsequent login.
  const sibling = await context.newPage();
  sibling.setDefaultTimeout(10000);
  await sibling.goto("/");
  await sibling.getByRole("button", { name: "Keluar" }).waitFor();
  await btn("Keluar").click();
  await sibling.getByRole("combobox", { name: "Akun" }).waitFor();
  await signIn("SECRETARY-B");
  assert.equal(
    await sibling.getByRole("button", { name: "Keluar" }).count(),
    0,
  );
  await sibling.close();
  await btn("Keluar").click();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: source retry, draft, file order, manual submission, department scope, book download, verification, correction, OCR, Director draft, cancel, late inbox after logout, approval stamped PDF verification, Hold, cancellation, manual release both recipient downloads, scoped dashboard, SSE updates, keyboard, sorting, themes, revocation, polling and cross-tab logout",
  );
} catch (e) {
  if (page)
    await page
      .screenshot({ path: "test-results/error.png", fullPage: true })
      .catch(() => {});
  throw e;
} finally {
  await browser?.close();
  await pool().end();
  server.kill("SIGTERM");
}
