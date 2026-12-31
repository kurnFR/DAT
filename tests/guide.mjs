// Run with no credentials. The guest test uses the real login page. Role tests mock the API.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = "http://127.0.0.1:" + (process.env.GUIDE_PORT || "3210");
const demo = process.env.GUIDE_PORT === "3200";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  guest.setDefaultTimeout(8000);
  const requests = [];
  guest.on("request", (request) => {
    if (request.url().includes("/api/"))
      requests.push(request.method() + " " + new URL(request.url()).pathname);
  });
  await guest.goto(origin);
  assert.equal(
    await guest.locator("body").getAttribute("data-dat-mode"),
    demo ? "synthetic" : "standalone",
  );
  const preview = guest.getByRole("button", {
    name: "Panduan interaktif",
  });
  if (demo) {
    await guest.getByRole("heading", { name: "Pilih peran demo" }).waitFor();
    if (process.env.GUIDE_SHOTS)
      await guest.screenshot({ path: ".pilot/guest.png" });
    for (const index of [0, 1]) {
      await preview.click();
      await guest.locator(".guide-option").nth(index).click();
      await guest.getByRole("button", { name: "Selanjutnya" }).click();
      await guest.keyboard.press("Escape");
      await guest.getByRole("dialog").waitFor({ state: "hidden" });
    }
  } else {
    await guest.getByLabel("ID pegawai").waitFor();
    assert.equal(await preview.count(), 0);
  }
  assert.deepEqual(requests, ["GET /api/inbox"]);
  assert.equal((await guest.context().cookies()).length, 0);
  await guest.close();
  console.log("Guest mode and authentication checked", origin);
  for (const [width, height, role, mode, assigned] of [
    [1084, 800, "MANAGER", "dark", false],
    [390, 844, "SECRETARY", "light", false],
    [768, 1024, "ADMIN", "light", false],
    [1366, 768, "PIC", "light", true],
    [360, 640, "SECRETARY", "dark", true],
    [812, 375, "DIRECTOR", "dark", false],
  ]) {
    if (demo && role === "ADMIN") continue;
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(5000);
    const errors = [];
    let expectSettingsSave = false,
      expectThemeSave = false;
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() !== "GET") {
        if (
          expectSettingsSave &&
          path === "/api/review-settings" &&
          route.request().method() === "POST"
        )
          expectSettingsSave = false;
        else if (
          expectThemeSave &&
          path === "/api/theme-settings" &&
          route.request().method() === "POST"
        )
          expectThemeSave = false;
        else errors.push("Unexpected write " + path);
      }
      if (path === "/api/inbox")
        return route.fulfill({
          json: {
            user: { id: role, role, name: "Pengguna Uji", department: "COMM" },
            people: assigned
              ? [
                  {
                    id: "PIC",
                    name: "Nadia",
                    manager: "MANAGER",
                    managerName: "Arif",
                  },
                ]
              : [],
            items: [],
            drafts: [],
            reporting: true,
            preferences: {
              settings: {
                theme: "Corporate",
                mode,
                accent: "auto",
                density: "roomy",
                motion: "system",
                font: "system",
                sidebar: "open",
              },
              locks: {},
            },
          },
        });
      if (role === "ADMIN" && path === "/api/integration-status")
        return route.fulfill({
          json: {
            mode: "standalone",
            externalDelivery: false,
            checkedAt: new Date().toISOString(),
            ocr: true,
            scanner: "outdated",
            mail: { waiting: 1, failed: 1 },
          },
        });
      if (role === "ADMIN" && path === "/api/theme-settings") {
        const change = route.request().postDataJSON();
        if (change)
          assert.deepEqual(change, {
            theme: "Marina",
            behavior: "LOCK",
            scope: "COMM",
            reason: "Uji identitas",
            version: "0",
          });
        const rows = change
          ? [
              {
                ...change,
                at: new Date().toISOString(),
                actor: "ADMIN",
                version: "1",
              },
            ]
          : [];
        return route.fulfill({
          json: {
            current: rows,
            history: rows,
            preferences: {
              settings: { theme: "Corporate", accent: "auto", mode },
              locks: {},
            },
          },
        });
      }
      if (role === "ADMIN" && path === "/api/review-settings") {
        const change = route.request().postDataJSON();
        const rows = change
          ? [
              {
                ...change,
                at: new Date().toISOString(),
                actor: "ADMIN",
                version: "1",
              },
            ]
          : [];
        return route.fulfill({ json: { current: rows, history: rows } });
      }
      if (role === "ADMIN" && path === "/api/admin")
        return route.fulfill({
          json: {
            users: [],
            departments: [{ id: "COMM", name: "Komersial" }],
            history: [],
            messages: [],
          },
        });
      errors.push(path);
      return route.abort();
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const shot = async (name) => {
      if (process.env.GUIDE_SHOTS)
        await page.screenshot({
          path: ".pilot/g-" + width + "-" + name + ".png",
        });
    };
    await page.goto(origin);
    await button("Panduan").waitFor();
    assert.equal(await button("Proposal baru").count(), Number(assigned));
    await shot("home");
    await click("Panduan");
    await shot("menu");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await click("Panduan");
    await click("Kenali halaman ini");
    for (let n = 0; n < 20; n++) {
      await page.locator(".screen-panel").waitFor();
      const info = await page.evaluate(() => {
        const ring = document
          .querySelector(".guide-ring")
          .getBoundingClientRect();
        const card = document
          .querySelector(".screen-panel")
          .getBoundingClientRect();
        return {
          top: ring.top,
          bottom: ring.bottom,
          tipTop: card.top,
          tipBottom: card.bottom,
          height: innerHeight,
          title: document.querySelector(".screen-panel h2").textContent,
        };
      });
      if (
        info.top < -1 ||
        info.bottom > info.height + 1 ||
        (info.tipTop < info.bottom && info.tipBottom > info.top)
      )
        throw Error(JSON.stringify({ width, n, info }));
      if (n === 0 || info.title === "Filter jalur masuk")
        await shot("live" + n);
      if (await button("Selesai").count()) {
        await click("Selesai");
        break;
      }
      await click("Selanjutnya");
    }
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    for (const path of ["manual", "core"]) {
      await click(role === "ADMIN" ? "Panduan" : "Coba simulasi proposal");
      await page
        .locator(".guide-option")
        .nth(path === "manual" ? 0 : 1)
        .click();
      await click("Selanjutnya");
      await click("Kembali");
      const visited = [];
      for (let step = 1; step <= 30; step++) {
        await page.locator(".guide-copy").waitFor();
        const data = await page.evaluate(() => {
          const rect = (s) => document.querySelector(s).getBoundingClientRect();
          const a = rect(".guide-viewport"),
            b = rect(".guide-ring"),
            c = rect(".guide-controls .primary");
          const target = [
            ...document.querySelectorAll(".guide-viewport [data-guide]"),
          ].find((el) => {
            const t = el.getBoundingClientRect();
            return (
              Math.abs(t.left - b.left - 5) < 2 &&
              Math.abs(t.top - b.top - 5) < 2 &&
              Math.abs(t.width - b.width + 10) < 2
            );
          });
          return {
            target: target?.dataset.guide,
            inside:
              b.top >= a.top - 1 &&
              b.bottom <= a.bottom + 1 &&
              b.left >= a.left - 1 &&
              b.right <= a.right + 1,
            blocked: !!target?.closest("[inert]"),
            visible: c.bottom <= innerHeight && c.right <= innerWidth,
            bounds: [a.width, a.height, b.x, b.y, b.width, b.height],
            page: document.querySelector(".guide-copy span").textContent,
          };
        });
        if (
          [1, 3, 5, 7, 10, 13, 14, 16, 20].includes(step) &&
          path === "manual"
        )
          await shot(step);
        assert.ok(
          data.target &&
            data.inside &&
            data.visible &&
            data.blocked &&
            data.page.startsWith(step + " / "),
          JSON.stringify({ width, step, path, data, errors }),
        );
        visited.push(data.target);
        if (data.target === "result") break;
        await click("Selanjutnya");
      }
      for (const milestone of [
        path === "manual" ? "upload" : "import",
        "record",
        "receive",
        "book",
        "verify",
        "notes",
        "print",
        "forward",
        "confirmForward",
        "approve",
        "decide",
        "release",
        "publish",
        "result",
      ])
        assert.ok(visited.includes(milestone), milestone);
      assert.equal(visited.includes("ack"), path === "core");
      await click("Selesai");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      console.log(width, role, path, visited.length);
    }
    if (role === "ADMIN") {
      await click("Tema aplikasi");
      await button("Indigo").waitFor();
      await page.getByLabel("Terapkan untuk").selectOption("COMM");
      await click("Orchid");
      await page.locator("html[data-theme=Orchid]").waitFor();
      await click("Batal");
      await page.locator("html[data-theme=Corporate]").waitFor();
      await click("Marina");
      await page.getByLabel("Kebijakan tema").selectOption("LOCK");
      assert.ok(await button("Simpan tema").isDisabled());
      await page.getByLabel("Alasan perubahan").fill("Uji identitas");
      for (const w of [1366, 390, 768]) {
        await page.setViewportSize({ width: w, height });
        await page.locator(".theme-heading").scrollIntoViewIfNeeded();
        await shot("themes-" + w);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      expectThemeSave = true;
      await click("Simpan tema");
      await page.getByText(/Tema tersimpan/).waitFor();
      await page.locator("html[data-theme=Corporate]").waitFor();
      await page.getByText(/Tema aktif · Marina · Dikunci/).waitFor();
      await click("Settings Center");
      await page.locator(".v2-center select").first().selectOption("COMM");
      await page.locator(".v2-center select").last().selectOption("DIRECTOR");
      await click("Aktifkan semua");
      assert.ok(await button("Simpan pengaturan").isDisabled());
      await page.getByLabel("Alasan perubahan").fill("Uji tampilan");
      expectSettingsSave = true;
      await click("Simpan pengaturan");
      await page.getByText(/Pengaturan tersimpan/).waitFor();
      await page.getByText(/Berlaku · COMM · Direktur/).waitFor();
      await shot("settings-admin");
      await click("Integrasi");
      await page.getByText(/Unggahan masuk karantina/).waitFor();
      await page.getByText("1 menunggu · 1 perlu diperiksa").waitFor();
      await shot("integration-admin");
      await click("Tampilan");
      await click("Ikuti pengaturan induk");
      assert.equal(
        await page.getByRole("switch", { checked: true }).count(),
        0,
      );
    }
    if (assigned) {
      await click("Proposal baru");
      await page
        .getByRole("link", {
          name: demo ? "kontrak-1.pdf" : "Unduh PDF contoh",
        })
        .waitFor();
      await button("Pilih berkas").waitFor();
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
