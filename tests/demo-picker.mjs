// Run on this local pair only. Exercises the synthetic sessions without acting on proposals.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { demoAccounts } from "../lib/demo-accounts.ts";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const base = "http://127.0.0.1:3200";
  const choose = page.getByRole("heading", { name: "Pilih peran demo" });
  const change = page.getByRole("button", { name: "Ganti peran" });
  for (const origin of [base, "http://localhost:3200"]) {
    await page.goto(origin);
    await choose.waitFor();
    assert.equal(await page.locator("input[type=password]").count(), 0);
    if (origin === base && process.env.GUIDE_SHOTS)
      await page.screenshot({ path: ".pilot/picker.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    if (origin === base && process.env.GUIDE_SHOTS)
      await page.screenshot({ path: ".pilot/picker-phone.png" });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page
      .getByRole("button", { name: "Administrator demo", exact: true })
      .click();
    await page.getByRole("heading", { name: "Tema aplikasi" }).waitFor();
    const sim = await (await page.request.get(origin + "/api/inbox")).json();
    assert.equal(sim.user.role, "DEMO_ADMIN");
    assert.equal(sim.items, undefined);
    assert.equal(
      (await page.request.get(origin + "/api/theme-settings")).status(),
      200,
    );
    for (const path of [
      "admin",
      "admin/proposals",
      "dashboard",
      "review-settings",
      "preferences",
    ])
      assert.equal(
        (await page.request.get(origin + "/api/" + path)).status(),
        403,
      );
    await page.reload();
    await page.getByRole("button", { name: "Marina", exact: true }).waitFor();
    await change.click();
    await choose.waitFor();
    assert.equal(
      (await page.request.get(origin + "/api/theme-settings")).status(),
      401,
    );
    for (const { dept, role, id } of origin === base
      ? demoAccounts
      : demoAccounts.slice(0, 1)) {
      if (id === "SECRETARY-B")
        await page.getByRole("button", { name: /Operasional/ }).click();
      const card = page.locator('[data-account="' + id + '"]');
      await card.click();
      await change.waitFor();
      const response = await page.request.get(origin + "/api/inbox");
      assert.equal(response.status(), 200);
      const data = await response.json();
      assert.equal(data.user.id, id);
      assert.equal(data.user.dept, dept);
      assert.equal(data.user.role, role);
      if (id === "SECRETARY-A") {
        assert.equal(
          (await page.request.get(origin + "/api/theme-settings")).status(),
          403,
        );
        assert.ok(data.items.length >= 12);
        await page.reload();
        await change.waitFor();
        await page.locator(".gridrow.record").first().waitFor();
      }
      if (["LEAD", "AUDITOR"].includes(role))
        await page
          .getByRole("heading", { name: "Dashboard", exact: true })
          .first()
          .waitFor();
      console.log(origin, id, data.items.length);
      await change.click();
      await choose.waitFor();
      assert.equal(
        (await page.request.get(origin + "/api/inbox")).status(),
        401,
      );
      if (id === "SECRETARY-A")
        await page.setViewportSize({ width: 1280, height: 800 });
    }
  }
  assert.deepEqual(errors, []);
  for (const [origin, id, status] of [
    [base, "ADMIN", 403],
    ["http://127.0.0.1:3210", "DEMO-ADMIN", 404],
    [base, "DEMO", 403],
    [base, "CUSTOM", 403],
    ["http://127.0.0.1:3210", "SECRETARY-A", 404],
  ]) {
    const res = await page.request.post(origin + "/api/demo/start", {
      headers: { origin },
      data: { id },
    });
    assert.equal(res.status(), status);
  }
  assert.equal(
    (
      await page.request.post(base + "/api/demo/start", {
        headers: { origin: "http://localhost:3200" },
        data: { id: "PIC-A" },
      })
    ).status(),
    403,
  );
  console.log(
    "Demo accounts, switch, logout, origin and standalone isolation passed",
  );
} finally {
  await browser.close();
}
