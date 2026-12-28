import { signedHeaders } from "../lib/signatures.ts";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { source } from "../scripts/source.mjs";
import { randomUUID } from "node:crypto";
import { config, demoPassword } from "../lib/db.ts";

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
    const check = page.getByRole("checkbox");
    assert.equal(await check.isDisabled(), true);
    await btn("Buka buku PDF").click();
    if (await page.evaluate(() => navigator.pdfViewerEnabled)) {
      await page.getByTitle("Pratinjau buku proposal").waitFor();
    } else {
      await page.getByText(/Pratinjau tidak tersedia/).waitFor();
      assert.equal(await check.isDisabled(), true);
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
  await btn("Verifikasi proposal").click();
  await page.getByText("Verifikasi Sekretaris tercatat.").waitFor();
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
  await page.locator(".book").screenshot({ path: "test-results/book.png" });
  await btn("Verifikasi proposal").click();
  await page.getByText("Verifikasi Sekretaris tercatat.").waitFor();
  await page.getByText("Simulasi lapangan " + run).click();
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
  assert.deepEqual(errors, []);
  console.log(
    "PASS: source retry, draft, file order, manual submission, department scope, book download, verification and responsive views",
  );
} catch (e) {
  if (page)
    await page
      .screenshot({ path: "test-results/error.png", fullPage: true })
      .catch(() => {});
  throw e;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
