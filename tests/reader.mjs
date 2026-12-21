import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.argv[2];
const legacy = JSON.parse(readFileSync(0, "utf8"));
const current = JSON.parse(readFileSync("site/diagrams.json", "utf8"));
const browser = await chromium.launch({ headless: true });
const errors = [];

async function openPage(width) {
  const page = await browser.newPage({ viewport: { width, height: 920 } });
  page.setDefaultTimeout(6000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400) errors.push(response.status() + " " + response.url());
  });
  await page.route("**/*", route => {
    if (route.request().url().startsWith(base)) return route.continue();
    errors.push("阅读器发出外部请求 " + route.request().url());
    return route.abort();
  });
  return page;
}

async function readChapter(page, diagram) {
  await page.waitForFunction(id =>
    document.querySelector('#chapters a[aria-current="page"]')?.hash === "#" + id, diagram.id);
  assert.equal(await page.locator("#figure-name").textContent(), diagram.figureTitle ?? diagram.title);
  const image = page.locator("#diagram-image");
  assert.equal(await image.getAttribute("src"), diagram.image);
  const loaded = await image.evaluate(async node => {
    await node.decode();
    return node.naturalWidth > 0 && node.naturalHeight > 0 && !node.hidden;
  });
  assert.ok(loaded, diagram.id);
}

async function checkReader() {
  const page = await openPage(1440);
  await page.goto(base);
  const links = page.locator("#chapters a");
  await links.first().waitFor();
  assert.equal(await links.count(), current.diagrams.length);
  const ids = new Set(current.diagrams.map(diagram => diagram.id));
  assert.equal(ids.size, current.diagrams.length);
  for (const old of legacy.diagrams) assert.ok(ids.has(old.id), "丢失旧书签 " + old.id);
  for (const [index, diagram] of current.diagrams.entries()) {
    if (index % 2) await links.nth(index).press("Enter");
    else await links.nth(index).click();
    await readChapter(page, diagram);
  }
  await page.locator("#zoom-in").click();
  assert.equal(await page.locator("#fit").getAttribute("aria-pressed"), "false");
  await page.locator("#fit").press("Enter");
  assert.equal(await page.locator("#fit").getAttribute("aria-pressed"), "true");
  for (const theme of ["dark", "light"]) {
    await page.selectOption("#theme", theme);
    await page.reload();
    await links.first().waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
  }

  const dial = page.locator('a[href^="/mjsip-call-test/"]');
  const initial = await dial.evaluateAll(nodes => nodes.map(node => node.href));
  assert.ok(initial.length >= 12);
  for (const target of ["rustpbx", "fs"]) {
    await page.selectOption("#sip-switch", target);
    const expected = initial.map(href => {
      const url = new URL(href);
      url.searchParams.set("switch", target);
      return url.href;
    });
    assert.deepEqual(await dial.evaluateAll(nodes => nodes.map(node => node.href)), expected);
  }
  await page.goto(base + "deployment.html");
  const buttons = page.locator("button[data-copy]");
  assert.ok(await buttons.count() > 0);
  assert.ok(await buttons.evaluateAll(nodes => nodes.every(node =>
    document.getElementById(node.dataset.copy)?.textContent.trim())));
  await page.close();
  console.log("已打开当前目录", ids.size, "张图，两组拨测链接各", initial.length, "条");
}

async function checkLegacyCatalog() {
  const page = await openPage(1280);
  // 升级时浏览器可能仍持有旧目录。保留真实旧引用，使用候选版脚本与静态资源。
  await page.route(base + "diagrams.json", route => route.fulfill({ json: legacy }));
  await page.goto(base + "?switch=rustpbx#browser");
  await readChapter(page, legacy.diagrams.find(diagram => diagram.id === "browser"));
  assert.equal(await page.inputValue("#sip-switch"), "rustpbx");
  for (const diagram of legacy.diagrams) {
    await page.goto(base + "?switch=rustpbx#" + diagram.id);
    await readChapter(page, diagram);
  }
  // 首次目录请求失败时显示明确提示，恢复服务并刷新应回到对应章节。
  await page.unroute(base + "diagrams.json");
  await page.route(base + "diagrams.json", route => route.abort(), { times: 1 });
  await page.reload();
  await page.locator("#load-error").waitFor();
  await page.reload();
  await page.locator("#reader").waitFor();
  assert.ok(await page.locator("#load-error").isHidden());
  await page.close();
  console.log("旧目录与书签、加载失败恢复通过");
}

try {
  await checkReader();
  await checkLegacyCatalog();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
