import { test, expect } from "@playwright/test";
import { toolGroups, toolPath } from "../../features/calculators/registry";
import { resourceCatalog } from "../../data/resources";

const canonicalOrigin = "https://usetoolbox.link";

test.beforeEach(async ({ context }) => {
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
});

test("资源导航可搜索、清除并恢复分类", async ({ page, request }) => {
  const response = await request.get("/");
  expect(await response.text()).toContain("Negative Space");
  await page.goto("/");
  const box = page.getByRole("searchbox", { name: "搜索工具站点" });
  await box.fill("negativespace.co");
  await expect(page.getByText("共 1 个站点")).toBeVisible();
  await expect(page.getByRole("link", { name: /Negative Space/ })).toBeVisible();
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(box).toBeFocused();
  await expect(page.locator(".tools-sections .tools-card:visible")).toHaveCount(resourceCatalog.flatMap(group => group.items).length);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator(".prototype-submit-entry")).toBeHidden();
  await box.fill("does-not-exist-anywhere");
  await expect(page.getByText("没有找到匹配的站点，换个关键词试试。")).toBeVisible();
  await page.locator('.tools-tabs:visible a[href="#image-editing"]').click();
  await expect(box).toHaveValue("");
  await expect(page).toHaveURL(/#image-editing$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("手机端在目录之间切换时页头位置保持一致，统计位于标题右侧", async ({ page }) => {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    const headerBounds = () => Promise.all(
      [".tools-brand", '.tools-sidebar-link[aria-label="GitHub"]', ".page-switch a:first-child", ".page-switch a:last-child"]
        .map(selector => page.locator(selector).boundingBox()),
    );
    const checkTitle = async (title: string, unit: string) => {
      const heading = page.getByRole("heading", { level: 1, name: title });
      const count = page.locator(".tools-profile .tools-total");
      await expect(heading).toBeVisible();
      await expect(count).toHaveText(new RegExp(`^共 [0-9]+ 个${unit}$`));
      const h = (await heading.boundingBox())!;
      const c = (await count.boundingBox())!;
      expect(c.x).toBeGreaterThanOrEqual(h.x + h.width);
      expect(c.y + c.height / 2).toBeCloseTo(h.y + h.height / 2, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      return [h.x, h.y, c.x + c.width];
    };
    const resources = await checkTitle("资源导航", "站点");
    const initialHeader = await headerBounds();
    expect(initialHeader.every(Boolean)).toBe(true);
    expect(initialHeader[1]!.x + initialHeader[1]!.width).toBeLessThanOrEqual(initialHeader[2]!.x);
    await page.locator('.page-switch a[href="/tools"]').click();
    expect(await checkTitle("在线工具", "工具")).toEqual(resources);
    expect(await headerBounds()).toEqual(initialHeader);
    await page.locator('.page-switch a[href="/"]').click();
    expect(await checkTitle("资源导航", "站点")).toEqual(resources);
    expect(await headerBounds()).toEqual(initialHeader);
  }
});

test("手机分类先切换并移动横栏，正文滚动途中不改选中项", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  for (const path of ["/", "/tools"]) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(path);
    const tabs = page.locator(".tools-tabs--inline");
    const search = page.getByRole("searchbox");
    await expect(tabs).toBeVisible();
    await expect(page.locator(".tools-sidebar .tools-tabs")).toBeHidden();
    expect((await tabs.boundingBox())!.y).toBeGreaterThanOrEqual((await search.boundingBox())!.y + (await search.boundingBox())!.height);
    await expect(tabs).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const first = tabs.locator("a").first();
    await expect(first).toHaveAttribute("aria-current", "location");
    const target = tabs.locator("a").nth(3);
    const hash = (await target.getAttribute("href"))!;
    await target.evaluate((link, targetHash) => {
      const nav = link.closest("nav")!;
      const trace = document.createElement("div");
      trace.id = "test-scroll-trace";
      trace.hidden = true;
      document.body.append(trace);
      const original = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (options) {
        if (`#${this.id}` === targetHash) {
          trace.dataset.begin = JSON.stringify({
            active: nav.querySelector('[aria-current="location"]')?.getAttribute("href"),
            top: scrollY,
            left: nav.scrollLeft,
            behavior: typeof options === "object" ? options.behavior : null,
          });
        }
        return original.call(this, options);
      };
      const observer = new MutationObserver(() => {
        if (nav.querySelector('[aria-current="location"]') !== link) trace.dataset.changed = "yes";
      });
      (link as HTMLAnchorElement).click();
      observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
      addEventListener("scrollend", () => observer.disconnect(), { once: true });
    }, hash);
    const trace = page.locator("#test-scroll-trace");
    await expect(trace).toHaveAttribute("data-begin", /smooth/);
    const started = JSON.parse((await trace.getAttribute("data-begin"))!);
    expect(started).toMatchObject({ active: hash, top: 0, behavior: "smooth" });
    expect(started.left).toBeGreaterThan(0);
    await expect.poll(() => page.locator(hash).evaluate(node =>
      Math.abs(node.getBoundingClientRect().top - parseFloat(getComputedStyle(node).scrollMarginTop)),
    )).toBeLessThan(2);
    await expect(target).toHaveAttribute("aria-current", "location");
    await expect(tabs).toHaveAttribute("data-stuck", "");
    await expect(tabs).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    expect(await trace.getAttribute("data-changed")).toBeNull();
    await page.keyboard.press("Home");
    await expect(first).toHaveAttribute("aria-current", "location");
    await expect(tabs).not.toHaveAttribute("data-stuck", "");
    await expect(tabs).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await page.setViewportSize({ width: 1200, height: 820 });
    await expect(tabs).toBeHidden();
    await expect(page.locator(".tools-sidebar .tools-tabs")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 820 });
  }
});

test("每个已注册的计算器独立路由由服务端给出可读内容", async ({ request }) => {
  const tools = toolGroups.flatMap(group => group.tools);
  expect((await request.get("/tools/toolbox-unknown-tool")).status()).toBe(404);
  for (const tool of tools) {
    const response = await request.get(toolPath(tool.id));
    expect(response.status(), tool.id).toBe(200);
    const html = await response.text();
    expect(html, tool.id).toContain(tool.name);
    expect(html, tool.id).toContain('id="calculator-output"');
    expect(html, tool.id).toContain('"@type":"WebApplication"');
    expect(html, tool.id).toContain(`${canonicalOrigin}${toolPath(tool.id)}`);
  }
});

test("旧页面链接可访问，旧工具 URL 保留场景锚点", async ({ page, request }) => {
  for (const [oldPath, newPath] of [["/index.html", "/"], ["/tools.html", "/tools"]]) {
    const legacy = await request.get(oldPath, { maxRedirects: 0 });
    expect(legacy.status(), oldPath).toBe(308);
    expect(legacy.headers().location).toBe(newPath);
  }
  expect((await request.get("/404.html")).status()).toBe(404);
  for (const id of ["pricing-adjustment-calculator", "pricing-adjustment"]) {
    const response = await request.get(`/tools?tool=${id}&from=saved&tag=a&tag=b`, { maxRedirects: 0 });
    expect(response.status(), id).toBe(308);
    expect(response.headers().location).toContain("/tools/pricing-adjustment?from=saved&tag=a&tag=b");
  }
  await page.goto("/tools?tool=pricing-adjustment&from=saved#discount");
  await expect(page).toHaveURL(/\/tools\/pricing-adjustment\?from=saved#discount$/);
  await expect(page.getByRole("button", { name: "促销折扣" })).toHaveAttribute("aria-pressed", "true");
  const editable = page.locator("#calculator-form input").first();
  await editable.fill("421");
  await page.getByRole("button", { name: "年付优惠" }).click();
  await expect(editable).not.toHaveValue("421");
  await page.getByRole("button", { name: "促销折扣" }).click();
  await expect(editable).toHaveValue("421");
});

test("计算、货币标识与动态订阅在浏览器本地更新", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  await page.goto("/tools/loan-payment");
  await page.locator("#tool-currency").selectOption("USD");
  await page.locator("#loan-principal").fill("1200");
  await page.locator("#loan-rate").fill("0");
  await page.locator("#loan-months").fill("12");
  await expect(page.locator("#calculator-output")).toContainText("$100");
  await page.reload();
  await expect(page.locator("#tool-currency")).toHaveValue("CNY");
  await expect(page.locator("#loan-principal")).not.toHaveValue("1200");
  await page.goto("/tools/subscription-cost");
  await page.getByRole("button", { name: "添加订阅" }).click();
  await expect(page.locator("#calculator-form fieldset")).toHaveCount(2);
  await page.locator("#calculator-form fieldset").last().locator("input[type=number]").fill("120");
  await page.locator("#calculator-form fieldset").last().locator("select").selectOption("annual");
  await expect(page.locator("#calculator-output")).toContainText("120.00");
  await page.getByRole("button", { name: "移除订阅 2" }).click();
  await expect(page.locator("#calculator-form fieldset")).toHaveCount(1);
  expect(writes).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test("首页打开登录弹窗，受限深链保留查询，独立登录页可用", async ({ page, request, context }) => {
  await page.goto("/");
  const entry = page.getByRole("link", { name: "提交网站" });
  await expect(entry).toBeVisible();
  await expect(page.getByRole("link", { name: "隐私政策" })).toHaveCount(0);
  await expect(page.locator(".tools-sidebar")).toHaveCSS("position", "fixed");
  await entry.click();
  const modal = page.getByRole("dialog", { name: "登录 / 注册" });
  await expect(page).toHaveURL("http://127.0.0.1:4179/");
  await expect(modal.getByLabel("用户名")).toBeFocused();
  const desktop = await modal.boundingBox();
  expect(desktop).not.toBeNull();
  expect(desktop!.width).toBeLessThanOrEqual(366);
  const usernameBox = (await modal.getByLabel("用户名").boundingBox())!;
  const passwordBox = (await modal.getByLabel("密码").boundingBox())!;
  expect(passwordBox.y - (usernameBox.y + usernameBox.height)).toBeLessThanOrEqual(40);
  const desktopViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 640 });
  const mobile = (await modal.boundingBox())!;
  expect(mobile.x).toBeGreaterThanOrEqual(12);
  expect(mobile.x + mobile.width).toBeLessThanOrEqual(308);
  await page.setViewportSize(desktopViewport);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(entry).toBeFocused();
  const account = "ql" + Date.now().toString(36);
  await entry.click();
  await modal.getByLabel("用户名").fill(account);
  await modal.getByLabel("密码").fill("toolboxlocal1234");
  await modal.getByRole("button", { name: "登录 / 注册" }).click();
  await expect(page).toHaveURL(/\/account$/);
  expect((await context.cookies()).some(cookie => cookie.httpOnly && cookie.sameSite === "Lax")).toBe(true);
  await expect(page.getByRole("link", { name: "隐私政策" })).toBeVisible();
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4179/");
  await page.goto("/account/orders?from=bookmark");
  await expect(modal).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/account?from=bookmark");
  await modal.getByLabel("用户名").fill(account);
  await modal.getByLabel("密码").fill("toolboxlocal1234");
  await modal.getByRole("button", { name: "登录 / 注册" }).click();
  await expect(page).toHaveURL(/\/account\?from=bookmark$/);
  const directLogin = await request.get("/login");
  expect(directLogin.status()).toBe(200);
  expect(directLogin.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await page.goto("/tools");
  await expect(page.locator(".tools-sidebar-actions").getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "GitHub" })).toBeVisible();
  await expect(page.locator("[data-toolbox-telemetry]")).toHaveCount(0);
  await page.goto("/account");
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4179/");
  await page.goto("/login?next=%2Faccount%2Fapplications%3Fview%3Dreview");
  await page.getByLabel("用户名").fill(account);
  await page.getByLabel("密码").fill("toolboxlocal1234");
  await page.getByRole("button", { name: "登录 / 注册" }).click();
  await expect(page).toHaveURL(/\/account\/applications\?view=review$/);
  await expect(page.getByRole("button", { name: /待审核/ })).toHaveAttribute("aria-pressed", "true");
});

test("关闭 JavaScript 的公开首屏和索引标记保持可读", async ({ browser, request }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false, viewport: { width: 390, height: 800 }, colorScheme: "dark", locale: "en-US",
  });
  try {
    await context.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4179/");
    await expect(page.getByRole("heading", { name: "资源导航" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
    await expect(page.getByRole("link", { name: /Negative Space/ })).toBeVisible();
    await expect(page.locator(".tools-sidebar")).not.toHaveCSS("position", "fixed");
    await page.getByRole("link", { name: "在线工具", exact: true }).click();
    await expect(page.getByRole("heading", { name: "在线工具" })).toBeVisible();
    await page.goto("http://127.0.0.1:4179/tools/loan-payment");
    await expect(page.locator("#calculator-output")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally { await context.close(); }
  const homeAuth = await request.get("/?auth=1&next=%2Faccount");
  expect(await homeAuth.text()).toContain('content="noindex, nofollow"');
  const home = await (await request.get("/")).text();
  expect(home).toContain(`rel="canonical" href="${canonicalOrigin}"`);
  for (const path of ["/advertise", "/terms", "/privacy", "/account", "/admin"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.headers()["x-robots-tag"], path).toBe("noindex, nofollow");
  }
  for (const path of ["/advertise", "/terms", "/privacy"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain('href="mailto:hello@usetoolbox.link"');
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${canonicalOrigin}/tools/loan-payment</loc>`);
  expect(sitemap).not.toMatch(/\/(?:account|admin|advertise|terms|privacy|login)<\/loc>/);
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${canonicalOrigin}/sitemap.xml`);
});

test("后台时间范围和站点筛选使用统一的站内下拉", async ({ page }) => {
  const local = await page.request.post("/api/auth/login", {
    data: { account: "qa" + Date.now().toString(36), password: "toolboxlocal1234" },
  });
  expect(local.status()).toBe(200);
  await page.goto("/account");
  const switchRole = page.getByRole("button", { name: "切到管理员" });
  await expect(async () => {
    if (!page.url().endsWith("/admin/account")) await switchRole.click({ timeout: 1_200 });
    await expect(page).toHaveURL(/\/admin\/account$/, { timeout: 1_200 });
  }).toPass({ timeout: 15_000 });
  const revenuePeriod = page.getByRole("combobox", { name: "收款时间范围", exact: true });
  await expect(revenuePeriod).toBeEnabled();
  await revenuePeriod.focus();
  await revenuePeriod.press("ArrowDown");
  await expect(page.getByRole("listbox", { name: "收款时间范围" })).toBeVisible();
  const revenueMenu = page.getByRole("listbox", { name: "收款时间范围" });
  expect((await revenueMenu.boundingBox())?.width).toEqual((await revenuePeriod.boundingBox())?.width);
  expect((await revenueMenu.boundingBox())!.width).toBeLessThan(100);
  await revenuePeriod.press("Escape");
  await expect(revenuePeriod).toHaveAttribute("aria-expanded", "false");
  const initialBounds = await revenuePeriod.boundingBox();
  await revenuePeriod.press("ArrowDown");
  await revenuePeriod.press("End");
  await revenuePeriod.press("Enter");
  await expect(revenuePeriod).toHaveText("180 天");
  expect((await revenuePeriod.boundingBox())?.width).toEqual(initialBounds?.width);
  await page.goto("/admin/sites");
  await page.setViewportSize({ width: 1440, height: 1400 });
  const category = page.getByRole("combobox", { name: "分类", exact: true });
  const group = page.getByRole("combobox", { name: "细分小组", exact: true });
  const status = page.getByRole("combobox", { name: "站点状态", exact: true });
  const adminSearch = page.getByRole("searchbox", { name: "搜索站点" });
  expect((await category.boundingBox())?.height).toEqual((await adminSearch.boundingBox())?.height);
  expect((await category.boundingBox())!.width).toBeLessThan(120);
  await expect(adminSearch).toHaveCSS("padding-bottom", "4px");
  await expect(category).toBeEnabled();
  await category.focus();
  await category.press("ArrowDown");
  const menu = page.getByRole("listbox", { name: "分类", exact: true });

  expect((await menu.boundingBox())!.width).toBeLessThan(125);
  expect((await menu.boundingBox())?.width).toEqual((await category.boundingBox())?.width);
  const fullMenuFits = await menu.evaluate(element => ({
    noOverflow: element.scrollHeight <= element.clientHeight + 1,
    scrollbar: getComputedStyle(element).scrollbarWidth,
  }));
  expect(fullMenuFits).toEqual({ noOverflow: true, scrollbar: "none" });
  await category.press("Escape");
  await page.setViewportSize({ width: 390, height: 600 });
  await category.scrollIntoViewIfNeeded();
  await category.click();
  const narrowMenu = (await menu.boundingBox())!;
  expect(narrowMenu.y).toBeGreaterThanOrEqual(0);
  expect(narrowMenu.y + narrowMenu.height).toBeLessThanOrEqual(600);
  await category.press("End");
  const lastOption = menu.getByRole("option").last();
  const end = (await lastOption.boundingBox())!;
  expect(end.y + end.height).toBeLessThanOrEqual(narrowMenu.y + narrowMenu.height + 1);
  await category.press("Escape");
  await page.setViewportSize({ width: 1280, height: 720 });
  await category.click();
  const first = menu.getByRole("option").nth(1);
  const name = await first.innerText();
  await first.click();
  await expect(category).toHaveText(name);
  await expect(menu).toBeHidden();
  await expect(group).toHaveText("全部小组");
  await group.click();
  const groupMenu = page.getByRole("listbox", { name: "细分小组" });
  const groupBox = (await group.boundingBox())!;
  expect(await groupMenu.boundingBox()).toMatchObject({ x: groupBox.x, width: groupBox.width });
  await group.press("Escape");
  await page.setViewportSize({ width: 390, height: 800 });
  const statusMenu = page.getByRole("listbox", { name: "站点状态" });
  await status.click();
  const bounds = await statusMenu.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await statusMenu.getByRole("option", { name: "全部状态" }).click();
  await expect(status).toHaveText("全部状态");
  await status.press("Space");
  await expect(statusMenu).toBeVisible();
  await status.press("Tab");
  await expect(statusMenu).toBeHidden();
});


test("正常注册、提交、审核、模拟付款、上线、延期和下架", async ({ page, request, browser }) => {
  test.setTimeout(90_000);
  const bootstrap = await (await request.get("/api/public/bootstrap")).json();
  expect(bootstrap.paymentMode).toBe("mock");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/account/apply?placement=free");
  const login = page.getByRole("dialog", { name: "登录 / 注册" });
  await expect(login).toBeVisible();
  await expect(page).toHaveURL(/\/advertise\?placement=free#apply$/);
  await login.getByLabel("用户名").fill("qa" + Date.now().toString(36));
  await login.getByLabel("密码").fill("toolboxlocal1234");
  await login.getByRole("button", { name: "登录 / 注册" }).click();
  await expect(page.getByRole("heading", { name: "网站资料" })).toBeVisible();
  await expect(page).toHaveURL(/\/advertise\?placement=free#apply$/);
  await expect(page.getByRole("button", { name: "免费收录" })).toHaveAttribute("aria-pressed", "true");
  const draft = page.locator('input[name="name"]');
  // The server-rendered form may receive focus before React has hydrated.
  await expect(async () => {
    await draft.clear();
    await draft.fill("本地草稿");
    await expect(page.locator("#apply")).toContainText("本地草稿", { timeout: 700 });
  }).toPass({ timeout: 10_000 });
  await page.reload();
  await expect(draft).toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1484, height: 900 });
  const name = "QA " + Date.now().toString(36);
  await page.getByRole("button", { name: "填入示例" }).click();
  await page.locator('input[name="name"]').fill(name);
  await page.getByRole("button", { name: "3 个月", exact: true }).click();
  await page.getByRole("button", { name: "提交审核" }).click();
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("待审核");
  await expect(page.getByRole("columnheader")).toHaveText([
    "订单号", "站点名称", "所属分类", "细分小组", "收录方式", "推广周期", "金额", "状态", "提交时间", "操作",
  ]);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole("button", { name: "切到管理员" }).click();
  await expect(page).toHaveURL(/\/admin\/account$/);
  await page.getByRole("link", { name: "审核管理" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name: "审核" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "通过审核" }).click();
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("待付款");
  await page.getByRole("button", { name: "切到用户" }).click();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("columnheader")).toHaveText([
    "订单号", "站点名称", "套餐", "推广周期", "支付方式", "金额", "状态", "收款时间", "操作",
  ]);
  await row.getByRole("button", { name: "立即付款" }).click();
  await page.getByLabel("收据邮箱").fill("toolbox-qa@example.org");
  await page.getByRole("button", { name: "确认付款" }).click();
  await expect(row).toContainText("已上线");
  await expect(row).toContainText("$14.97");
  await row.getByRole("button", { name: "收据" }).click();
  await expect(page.getByRole("dialog")).toContainText("收款时间（UTC）");
  await expect(page.getByRole("button", { name: "打印收据" })).toBeVisible();
  const anotherUser = await browser.newContext();
  try {
    const sameSite = "http://127.0.0.1:4179";
    const registered = await anotherUser.request.post(sameSite + "/api/auth/login", { data: { account: "qb" + Date.now().toString(36), password: "toolboxlocal5678" } });
    expect(registered.status()).toBe(200);
    const ownRecords = await anotherUser.request.get(sameSite + "/api/account/applications");
    expect(await ownRecords.json()).toEqual({ applications: [] });
  } finally { await anotherUser.close(); }
  await page.getByRole("button", { name: "关闭" }).click();
  await page.goto("/");
  await expect(page.locator("#home-promotion").getByRole("link", { name: new RegExp(name) })).toBeVisible();
  await page.goto("/account/traffic");
  await expect(page.getByRole("heading", { name: "流量统计" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText([
    "站点名称", "分类", "细分小组", "展示方式", "状态", "曝光量", "点击量", "点击率", "点击占比",
  ]);
  await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("dialog", { name: "站点信息" }).getByRole("link", { name: "访问站点" })).toBeVisible();
  await page.getByRole("button", { name: "关闭" }).click();
  await page.getByRole("button", { name: "切到管理员" }).click();
  await expect(page).toHaveURL(/\/admin\/account$/);
  const revenuePeriod = page.getByRole("combobox", { name: "收款时间范围", exact: true });
  await expect(revenuePeriod).toBeEnabled();
  await revenuePeriod.focus();
  await revenuePeriod.press("ArrowDown");
  await expect(page.getByRole("listbox", { name: "收款时间范围" })).toBeVisible();
  await revenuePeriod.press("Escape");
  await expect(revenuePeriod).toHaveAttribute("aria-expanded", "false");
  await revenuePeriod.press("ArrowDown");
  await revenuePeriod.press("ArrowDown");
  await revenuePeriod.press("Enter");
  await expect(revenuePeriod).toHaveText("30 天");
  await expect(page.getByRole("heading", { name: "近 7 日点击趋势" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("$14.97");
  await expect(page.getByRole("columnheader")).toHaveText([
    "订单号", "站点名称", "分类", "细分小组", "展示方式", "状态", "贡献收入", "曝光量", "点击量", "点击率",
  ]);
  await page.goto("/admin/sites");
  const siteTable = page.getByRole("region", { name: "站点明细" });
  await expect(siteTable.getByRole("columnheader")).toHaveText([
    "站点名称", "所属分类", "细分小组", "展示类型", "推广周期", "推广表现", "操作",
  ]);
  await expect(siteTable.locator("tbody > tr")).toHaveCount(50);
  await page.getByRole("button", { name: "下一页" }).click();
  await expect(page.getByText(/第 2 \/ \d+ 页/)).toBeVisible();
  await expect(siteTable.locator("tbody > tr")).toHaveCount(50);
  await page.goto("/admin/sites?view=promotions");
  const report = await page.request.get("/api/admin/orders/csv");
  expect(report.status()).toBe(200);
  expect(await report.text()).toContain(name);
  const site = page.getByRole("row").filter({ hasText: name });
  await expect(site).toContainText("90 天");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.getByRole("link", { name: "站点收录" })).toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.locator(".prototype-table-wrap").evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
  expect(await page.getByRole("searchbox", { name: "搜索站点" }).evaluate(element => element.clientWidth)).toBeGreaterThan(250);
  await page.setViewportSize({ width: 1484, height: 900 });
  await site.getByRole("button", { name: "延期" }).click();
  await page.getByRole("button", { name: "7 天", exact: true }).click();
  await expect(page.getByLabel("自定义天数")).toHaveValue("7");
  await page.getByRole("button", { name: "30 天", exact: true }).click();
  await page.getByRole("button", { name: "确认延期" }).click();
  await expect(site).toContainText("120 / 120 天");
  page.once("dialog", dialog => dialog.accept());
  await site.getByRole("button", { name: "下架" }).click();
  await expect(site).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator("#home-promotion").getByRole("link", { name: new RegExp(name) })).toHaveCount(0);
});
