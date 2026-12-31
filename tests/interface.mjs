// Exercise the actual UI with browser-local fixtures. No credentials or data writes.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const url = "http://127.0.0.1:" + (process.env.GUIDE_PORT || "3200");
try {
  const page = await browser.newPage({ hasTouch: true });
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  let settings;
  await page.route("**/api/**", (route) => {
    const req = route.request();
    if (
      req.method() !== "GET" ||
      new URL(req.url()).pathname !== "/api/inbox"
    ) {
      errors.push(req.method() + " " + req.url());
      return route.abort();
    }
    if (!settings)
      return route.fulfill({
        status: 401,
        json: { error: "Silakan masuk kembali" },
      });
    return route.fulfill({
      json: {
        user: {
          id: "SECRETARY-A",
          role: "SECRETARY",
          name: "Nadia Sari",
          department: "Komersial",
        },
        reporting: true,
        items: [],
        drafts: [],
        people: [{ id: "PIC", name: "Nia", manager: "M", managerName: "Mira" }],
        preferences: { settings, locks: {} },
      },
    });
  });
  const cdp = await page.context().newCDPSession(page);
  const dimensions = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert.ok(overflow <= 0, width + "px viewport overflow " + overflow);
  };
  const aligned = () => {
    const marker = document.querySelector(".selection").getBoundingClientRect();
    const button = document
      .querySelector(".selection ~ [aria-pressed=true]")
      .getBoundingClientRect();
    return (
      Math.abs(marker.left - button.left) < 1 &&
      Math.abs(marker.right - button.right) < 1 &&
      Math.abs(marker.top - button.top) < 1 &&
      Math.abs(marker.bottom - button.bottom) < 1
    );
  };
  await page.goto(url);
  if (
    (await page.locator("body").getAttribute("data-dat-mode")) === "synthetic"
  ) {
    await page.waitForSelector(".demo-role");
    for (const width of [320, 390, 768, 1180, 1440]) {
      await dimensions(width, 820);
      await page.waitForFunction(aligned);
    }
    const buttons = page.locator(".demo-teams button");
    await buttons.last().click();
    await page.waitForSelector('[data-account="SECRETARY-B"]');
    await page.waitForFunction(() => {
      const el = document.querySelector(".selection");
      const [a, b] = document.querySelectorAll(".demo-teams button");
      const x = el.getBoundingClientRect().left;
      return (
        x > a.getBoundingClientRect().left + 1 &&
        x < b.getBoundingClientRect().left - 1
      );
    });
    await buttons.first().evaluate((el) => el.click());
    await page.waitForFunction(aligned);
    await page.waitForSelector('[data-account="SECRETARY-A"]');
    console.log("Department selection reversed and settled");
  } else {
    await page.getByLabel("ID pegawai").waitFor();
    await dimensions(320, 640);
    await page.getByText("Aktivasi akun", { exact: true }).click();
    await page.getByLabel("Kode aktivasi").waitFor();
  }
  const darkPalettes = new Set();
  for (const [theme, mode, motion, systemMotion] of [
    ["Corporate", "light", "system", "reduce"],
    ["Corporate", "dark", "system", "reduce"],
    ["Emerald", "dark", "system", "reduce"],
    ["Midnight", "dark", "system", "reduce"],
    ["Minimal", "dark", "system", "reduce"],
    ["Indigo", "dark", "system", "reduce"],
    ["Marina", "dark", "system", "reduce"],
    ["Ocean", "dark", "reduced", "no-preference"],
    ["Violet", "dark", "system", "reduce"],
    ["Indigo", "light", "system", "reduce"],
    ["Marina", "light", "reduced", "no-preference"],
    ["Orchid", "dark", "system", "reduce"],
    ["Cakrawala", "light", "system", "reduce"],
    ["Cakrawala", "dark", "system", "reduce"],
    ["Apple", "light", "system", "reduce"],
    ["Apple", "dark", "system", "reduce"],
  ]) {
    settings = {
      theme,
      mode,
      motion,
      font: "system",
      density: "roomy",
      accent: "auto",
      sidebar: "open",
    };
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [
        { name: "prefers-reduced-motion", value: systemMotion },
        { name: "prefers-contrast", value: "more" },
        { name: "prefers-reduced-transparency", value: "reduce" },
      ],
    });
    await page.reload();
    await page.waitForSelector("html[data-theme=" + theme + "]");
    if (mode === "dark") {
      const background = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      );
      assert.ok(
        !darkPalettes.has(background),
        theme + " has an indistinguishable dark background",
      );
      darkPalettes.add(background);
    }
    for (const width of [320, 360, 390, 768, 820, 1024, 1366, 360]) {
      await dimensions(width, 810);
      if (width === 1366) {
        assert.equal(
          await page
            .locator("nav")
            .evaluate((el) => getComputedStyle(el).backdropFilter),
          "none",
        );
        if (theme === "Cakrawala") {
          const rail = page.locator(".workspace-nav");
          const width = () => rail.evaluate((e) => e.offsetWidth);
          const initial = await width();
          await page.getByRole("button", { name: "Ciutkan navigasi" }).click();
          assert.ok((await width()) < initial);
          await page.getByRole("button", { name: "Perluas navigasi" }).click();
          const grip = page.getByRole("separator", { name: "Lebar navigasi" });
          await grip.press("ArrowRight");
          assert.equal(await width(), initial + 16);
          await grip.press("Enter");
          assert.equal(await width(), initial);
          await page.keyboard.press("Control+k");
          const search = page.getByLabel("Kata pencarian");
          await search.fill("draf");
          await search.press("Enter");
          await page.getByText("Belum ada draf tersimpan.").waitFor();
          await page.locator("[data-guide=inbox]").click();
        }
        if (theme === "Marina")
          assert.equal(
            await page
              .locator(".profile strong")
              .evaluate((el) => getComputedStyle(el).color),
            "rgb(241, 252, 255)",
          );
      }
      await page.waitForFunction(aligned);
    }
    assert.equal(
      await page
        .locator("nav")
        .evaluate((el) => getComputedStyle(el).backdropFilter),
      "none",
    );
    await page.locator("[data-guide=drafts]").click();
    await page.getByText("Belum ada draf tersimpan.").waitFor();
    assert.ok(await page.evaluate(aligned));
    await page.locator("[data-guide=inbox]").click();
    const trigger = page.getByRole("button", { name: "Tampilan", exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".sheet");
    assert.equal(await page.locator(".theme-gallery button").count(), 10);
    if (mode === "dark")
      assert.notEqual(
        await page
          .locator('.theme-gallery [data-theme="Corporate"]')
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(255, 255, 255)",
      );
    await page.getByRole("button", { name: "Minimal", exact: true }).click();
    await page.waitForSelector("html[data-theme=Minimal]");
    assert.equal(
      await page
        .locator(".sheet")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    await page.keyboard.press("Escape");
    await page.waitForSelector("html[data-theme=" + theme + "]");
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-label") === "Tampilan",
    );
    console.log(
      theme,
      mode,
      "reduced motion, solid surfaces, focus return and responsive layout passed",
    );
  }
  assert.equal(darkPalettes.size, 10);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
