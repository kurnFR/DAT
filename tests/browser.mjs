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
      await btn("Warna tinta").click();
      await label("Kode HEX").fill("#12XY");
      assert.ok(await btn("Pakai warna").isDisabled());
      await label("Kode HEX").fill("A35");
      await btn("Pakai warna").click();
      for (const [tool, kind] of [
        ["Kotak", "RECT"],
        ["Lingkaran", "ELLIPSE"],
      ]) {
        await btn(tool).click();
        const area = await page.locator(".folio svg").boundingBox();
        const top = kind === "RECT" ? 110 : 200;
        await page.mouse.move(area.x + 195, area.y + top + 50);
        await page.mouse.down();
        await page.mouse.move(area.x + 50, area.y + top);
        await page.mouse.up();
        const shape = page.locator(`.folio [data-annotation="${kind}"]`);
        await shape.waitFor();
        assert.equal(await shape.getAttribute("stroke"), "#AA3355");
      }
      await btn("Teks").click();
      const area = await page.locator(".folio svg").boundingBox();
      await page.mouse.click(area.x + 60, area.y + 280);
      await label("Isi anotasi").fill("Periksa biaya");
      await btn("Tebal").click();
      await btn("Latar teks").click();
      await btn("Kuning").click();
      await btn("Pakai warna").click();
      await btn("Terapkan teks").click();
      const text = page.locator(".folio .annotation-copy");
      await text.waitFor();
      await btn("Sembunyikan anotasi").click();
      await text.waitFor({ state: "detached" });
      assert.equal(await automatic.count(), 1);
      await btn("Tampilkan anotasi").click();
      await text.waitFor();
      await btn("Urungkan").click();
      await text.waitFor({ state: "detached" });
      await btn("Ulangi").click();
      await text.waitFor();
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
        await page
          .locator(".folio rect:not([data-automatic],[data-annotation])")
          .count(),
        1,
      );
      assert.equal(await page.locator(".folio [data-annotation]").count(), 3);
      assert.equal(
        await page.locator(".folio .annotation-copy").innerText(),
        "Periksa biaya",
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
  await btn("Coba V2").click();
  await btn("Integrasi").click();
  await page
    .locator(".service")
    .filter({ hasText: "OCR lokal" })
    .getByText("Terhubung")
    .waitFor();
  await page.getByText("Contoh kartu notifikasi").click();
  await btn("Email").click();
  await page.locator(".notice-card.mail").waitFor();
  await btn("Tutup").click();
  await btn("Pratinjau notifikasi").click();
  const noticeLink = page.locator(".notice-card a").first();
  const noticeHref = await noticeLink.getAttribute("href");
  assert.match(noticeHref, /^\/\?notice=[a-f0-9]{64}$/);
  await noticeLink.click();
  await page
    .getByRole("dialog")
    .getByText(title, { exact: false })
    .first()
    .waitFor();
  await btn("Tutup").click();
  assert.equal(page.url(), origin + "/");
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
  async function switchV2(on) {
    await btn("Coba V2").click();
    await btn(on ? "Aktifkan semua" : "Matikan semua").click();
    await btn("Simpan pengaturan").click();
    await page.getByText(/Pengaturan tersimpan/).waitFor();
    await btn("Tutup").click();
  }
  await switchV2(true);
  await btn("Filter & favorit").click();
  await page.getByRole("combobox", { name: "Tahap" }).selectOption("forward");
  await label("Nama favorit").fill("Siap dikirim");
  await btn("Simpan favorit").click();
  await btn("Siap dikirim").waitFor();
  await fit();
  await page.reload();
  await btn("Siap dikirim").click();
  await page.locator("[data-guide=queue]").click();
  assert.equal(
    await page.getByRole("combobox", { name: "Tahap" }).inputValue(),
    "forward",
  );
  await page.getByRole("checkbox", { name: "Pintasan keyboard" }).check();
  await page.locator("[data-guide=queue]").click();
  await page.keyboard.press("j");
  await page.locator(".record:focus").waitFor();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.getByText("Minta koreksi berkas").click();
  await page.getByText("Pilih templat", { exact: true }).click();
  assert.ok(await btn("Gunakan templat").isDisabled());
  await label("Rincian templat").fill("halaman enam");
  await btn("Gunakan templat").click();
  const correctionText = page.locator(".correction textarea[name=reason]");
  assert.match(await correctionText.inputValue(), /halaman enam/);
  await correctionText.fill("Batal jk/");
  assert.equal(await correctionText.inputValue(), "Batal jk/");
  await btn("Tutup").click();
  await page.locator("[data-guide=queue]").click();
  await page.getByRole("checkbox", { name: "Pintasan keyboard" }).uncheck();
  await btn("Hapus favorit").click();
  await btn("Siap dikirim").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: /Atur ulang ·/ }).click();
  await page.getByText("Simulasi lapangan " + run).click();
  await btn("Buka buku PDF").click();
  await page.locator(".v2-book.current img").first().waitFor();
  await btn("Original").click();
  await page.locator(".v2-book.previous img").first().waitFor();
  assert.equal(await btn("Setujui").count(), 0);
  assert.equal(await btn("Revisi aktif").count(), 0);
  assert.equal(await btn("Fokus AI").count(), 0);
  await btn("Kembali ke revisi").click();
  await page.locator(".v2-book.current img").first().waitFor();
  await btn("AI Review").click();
  await page.locator(".v2-summary").waitFor();
  await page.locator(".v2-compare").waitFor();
  await btn("AI Chat").click();
  await btn("Apa perubahan revisi?").click();
  await btn("Tanya asisten").click();
  await page.getByText(/Hasil OCR dibanding/).waitFor();
  await btn("Tutup").click();
  await switchV2(false);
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
  async function desk(director = false) {
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.locator(".record").getByText(title, { exact: true }).click();
    if (!director) await btn("Buka buku PDF").click();
    await page.locator(".folio img").first().waitFor({ timeout: 25000 });
    if (director) {
      assert.equal(await btn("Buka buku PDF").count(), 0);
      assert.equal(await btn("Berikutnya").count(), 0);
      assert.equal(await page.locator(".folio").count(), 2);
      const scroll = page.locator(".paper-scroll");
      await scroll.evaluate((e) => (e.scrollTop = e.scrollHeight));
      await page.getByText("Hal. 2 / 2", { exact: true }).waitFor();
      await scroll.evaluate((e) => (e.scrollTop = 0));
      await page.getByText("Hal. 1 / 2", { exact: true }).waitFor();
      if (!(await btn("Detail").isVisible())) await btn("AI Review").click();
      await btn("Detail").click();
    }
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
  await desk(true);
  const divider = page.getByRole("separator", { name: "Lebar AI Review" });
  const panelWidth = () =>
    page.locator("#director-panel").evaluate((e) => e.offsetWidth);
  const originalWidth = await panelWidth();
  const dragPanel = async (delta) => {
    const grip = await divider.boundingBox();
    const x = Math.round(grip.x + grip.width / 2),
      y = Math.round(grip.y + grip.height / 2);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + delta, y, { steps: 5 });
    await page.mouse.up();
  };
  await dragPanel(-120);
  assert.equal(await panelWidth(), originalWidth + 120);
  await dragPanel(48);
  assert.equal(await panelWidth(), originalWidth + 72);
  await divider.press("ArrowLeft");
  assert.equal(await panelWidth(), originalWidth + 88);
  await divider.press("ArrowRight");
  await btn("Sembunyikan panel").click();
  await divider.waitFor({ state: "hidden" });
  await btn("AI Review").click();
  assert.equal(await panelWidth(), originalWidth + 72);
  await btn("AI Chat").click();
  await label("Tanya isi buku").fill("sorot 12 unit");
  await btn("Tanya asisten").click();
  await btn("Tutup pratinjau").click();
  await btn("Detail").click();
  await btn("Paraf").click();
  const box = await page.locator(".folio svg").first().boundingBox();
  await page.mouse.move(box.x + 70, box.y + 210);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 190, { steps: 8 });
  await page.mouse.move(box.x + 170, box.y + 215, { steps: 6 });
  await page.mouse.up();
  await label("Catatan tinjauan").fill("Periksa jumlah dan lampiran");
  await btn("Tutup").click();
  await desk(true);
  assert.equal(await panelWidth(), originalWidth + 72);
  await divider.dblclick();
  assert.equal(await panelWidth(), originalWidth);
  assert.equal(
    await label("Catatan tinjauan").inputValue(),
    "Periksa jumlah dan lampiran",
  );
  assert.equal(await page.locator(".folio polyline").count(), 1);
  await page.screenshot({ path: "test-results/director.png" });
  const decisions = [];
  page.on("request", (req) => {
    if (
      req.url().endsWith("/review") &&
      req.postDataJSON()?.action === "DECIDE"
    )
      decisions.push(req.postDataJSON());
  });
  for (const action of ["Setujui", "Tolak", "Minta revisi"]) {
    await btn(action).click();
    const dialog = page.getByRole("alertdialog", {
      name: action + " proposal ini?",
    });
    await dialog.waitFor();
    assert.equal(await btn("Konfirmasi keputusan").count(), 0);
    assert.equal(
      await btn("Tidak").evaluate((el) => document.activeElement === el),
      true,
    );
    await label("Alasan Direktur (opsional)").fill("Dibatalkan");
    if (action === "Tolak") await page.keyboard.press("Escape");
    else await btn("Tidak").click();
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(
      (text) => document.activeElement?.textContent.trim() === text,
      action,
    );
    assert.equal(decisions.length, 0);
  }
  // Test optional tools only after exercising the unchanged decision dialog.
  await btn("Tutup").click();
  await btn("Coba V2").click();
  await btn("Aturan & keputusan").click();
  await btn("Isi contoh simulasi").click();
  await page
    .getByRole("switch", { name: "Wajib saat Setujui elektronik" })
    .check();
  await btn("Pratinjau konfigurasi").click();
  await btn("Terbitkan konfigurasi").click();
  await page.getByText(/Konfigurasi v.* diterbitkan/).waitFor();
  await btn("Tutup").click();
  await desk(true);
  await btn("Sorotan").click();
  await page.locator(".dat-findings").waitFor();
  await btn("Klarifikasi").click();
  await btn("Kirim pertanyaan").click();
  await page.locator(".question-thread").waitFor();
  await btn("Tutup klarifikasi").click();
  async function signTestStroke() {
    const pad = page.locator(".decision-ink svg");
    await pad.scrollIntoViewIfNeeded();
    const r = await pad.boundingBox();
    await page.mouse.move(r.x + 20, r.y + 20);
    await page.mouse.down();
    await page.mouse.move(r.x + 92, r.y + 51, { steps: 7 });
    await page.mouse.up();
    await page.waitForSelector(".reader-confirm .primary:enabled");
  }
  await btn("Setujui").click();
  assert.ok(await btn("Ya").isDisabled());
  await signTestStroke();
  await btn("Tidak").click();
  assert.equal(decisions.length, 0);
  for (const [width, height] of [
    [844, 390],
    [320, 640],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await fit();
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll(".reader-action")).every(
        (button) => {
          const r = button.getBoundingClientRect();
          return button.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        },
      ),
    );
  }
  await page.screenshot({ path: "test-results/director-phone.png" });
  await btn("Setujui").click();
  assert.equal(await label("Alasan Direktur (opsional)").inputValue(), "");
  assert.ok(await btn("Ya").isDisabled());
  await signTestStroke();
  await btn("Ya").click();
  await page.getByText("Keputusan tercatat. Hasil belum dirilis.").waitFor();
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0].outcome, "APPROVED");
  assert.equal(decisions[0].confirmed, true);
  assert.equal(decisions[0].reason, "");
  await page
    .locator(".record")
    .filter({ hasText: title })
    .getByText("Disetujui · belum dirilis", { exact: true })
    .waitFor();
  await desk(true);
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
    "Indigo",
    "Marina",
    "Orchid",
    "Cakrawala",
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
    await page.locator(".theme-gallery").waitFor({ state: "hidden" });
    const savedTheme = page.getByText("Tampilan tersimpan · " + name, {
      exact: true,
    });
    await savedTheme.waitFor();
    assert.ok(
      await savedTheme.evaluate((el) => {
        const style = getComputedStyle(el);
        const luminance = (color) => {
          const channels = color
            .match(/\d+/g)
            .slice(0, 3)
            .map((n) => Number(n) / 255)
            .map((c) =>
              c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
            );
          return (
            channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
          );
        };
        const text = luminance(style.color),
          background = luminance(style.backgroundColor);
        return (
          (Math.max(text, background) + 0.05) /
            (Math.min(text, background) + 0.05) >=
          4.5
        );
      }),
    );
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
