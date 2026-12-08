import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resourceGroups } from "../features/resources/services/catalog";
import { expireOverdueOrders, listPublicSites } from "../src/worker/db";
import { checkoutOriginAllowed } from "../src/worker/payments";

import { hashPassword, verifyPassword } from "../src/worker/auth.ts";
import {
  DEFAULT_SETTINGS,
  TREND_RANGES,
  dayKey,
  isValidCredential,
  isValidHttpUrl,
  makeOrderNo,
  normalizeSiteGroup,
  parseTrendDays,
  recentDayKeys,
  sanitizeSettings,
} from "../src/shared/types.ts";

test("投稿使用新小组名并兼容原分类中的旧标签", () => {
  for (const [category, previous, current] of [
    ["culture-science", "女性资料", "社会与文化"],
    ["encyclopedia", "心理与性别", "心理与人际关系"],
  ]) {
    const groups = resourceGroups(category);
    assert(groups.includes(current));
    assert(!groups.includes(previous));
    assert.equal(normalizeSiteGroup(category, previous), current);
    assert.equal(normalizeSiteGroup(category, current), current);
    assert.equal(normalizeSiteGroup("image-editing", previous), previous);
    assert.equal(normalizeSiteGroup(category, null), null);
  }
});

test("账号与密码允许 8–16 位小写英文字母或数字", () => {
  for (const value of ["abcdefgh", "12345678", "abcd1234", "1234567890abcdef"]) {
    assert.equal(isValidCredential(value), true, value);
  }
  for (const value of ["abcdefg", "1234567890abcdefg", "Abcd1234", "abcd中文12", "abcd１２３４", "abc_1234", "abcd1234\n", " abcd1234"]) {
    assert.equal(isValidCredential(value), false, JSON.stringify(value));
  }
});

test("hashPassword 与 verifyPassword 使用随机盐 PBKDF2 校验", async () => {
  const hashA = await hashPassword("123456");
  const hashB = await hashPassword("123456");

  assert.match(hashA, /^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.notEqual(hashA, hashB);
  assert.equal(await verifyPassword("123456", hashA), true);
  assert.equal(await verifyPassword("wrong-pass", hashA), false);
  assert.equal(await verifyPassword("123456", "broken-format"), false);
  assert.equal(await verifyPassword("123456", "pbkdf2$999$00$00"), false);
});

test("sanitizeSettings 对非法值和边界做稳定约束", () => {
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
  assert.equal(sanitizeSettings(undefined).homeMonthly, 4.99);
  assert.equal(sanitizeSettings({ descMaxLen: 48 }).descMaxLen, 45);
  const clamped = sanitizeSettings({
    homeSlots: 99,
    categorySlots: 0,
    categoryMonthly: 0.1,
    homeMonthly: 18.456,
    paymentHours: 500,
    nameMaxLen: 2,
    descMaxLen: 180,
  });
  assert.deepEqual(clamped, {
    homeSlots: 12,
    categorySlots: 1,
    homeMonthly: 18.46,
    paymentHours: 168,
    nameMaxLen: 8,
    descMaxLen: 45,
  });
});

test("推广期满时自动下架，付款超时与收据记录独立保留", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const migration of ["0001_init.sql", "0004_application_site_group.sql"]) {
      db.exec(readFileSync(new URL(`../migrations/${migration}`, import.meta.url), "utf8"));
    }
    const d1 = {
      prepare(sql) {
        const stmt = db.prepare(sql);
        return {
          bind(...args) {
            return {
              async run() { return { meta: stmt.run(...args) }; },
              async all() { return { results: stmt.all(...args) }; },
            };
          },
        };
      },
    };
    const insert = db.prepare(`
      INSERT INTO applications (id, order_no, user_id, name, url, desc, category, placement,
        status, pay_by, paid_at, expires_at, receipt_email, created_at, updated_at)
      VALUES (?, ?, 'user', ?, 'https://example.test', '简介', 'image-editing', ?, ?, ?, ?, ?, ?, 100, 100)
    `);
    const entries = [
      ["ending", "home", "live", null, 130, 200, "receipts@example.test"],
      ["old", "home", "live", null, 140, 201, null],
      ["new", "home", "live", null, 150, 300, null],
      ["free", "free", "live", null, null, null, null],
      ["overdue", "home", "payment", 200, null, null, null],
      ["pending", "home", "payment", 201, null, null, null],
    ];
    for (const [id, ...fields] of entries) insert.run(id, id, id, ...fields);

    assert.deepEqual((await listPublicSites(d1, 199)).map(({ id }) => id), ["free", "ending", "old", "new"]);
    assert.deepEqual((await listPublicSites(d1, 200)).map(({ id }) => id), ["free", "old", "new"]);
    assert.equal(await expireOverdueOrders(d1, 200), true);
    assert.equal(await expireOverdueOrders(d1, 200), false);
    const expected = { ending: "removed", old: "live", new: "live", free: "live", overdue: "expired", pending: "payment" };
    assert.deepEqual(Object.fromEntries(db.prepare("SELECT id, status FROM applications").all().map(({ id, status }) => [id, status])), expected);
    const receipt = db.prepare("SELECT paid_at, expires_at, receipt_email FROM applications WHERE id = 'ending'").get();
    assert.deepEqual({ ...receipt }, { paid_at: 130, expires_at: 200, receipt_email: "receipts@example.test" });
  } finally {
    db.close();
  }
});

test("parseTrendDays、isValidHttpUrl 与 makeOrderNo 行为正确", () => {
  for (const days of TREND_RANGES) {
    assert.equal(parseTrendDays(String(days)), days);
  }
  assert.equal(parseTrendDays("15"), 7);
  assert.equal(parseTrendDays(null), 7);

  assert.equal(isValidHttpUrl("https://example.com/tool")?.hostname, "example.com");
  assert.equal(isValidHttpUrl("http://localhost:8787")?.port, "8787");
  assert.equal(isValidHttpUrl("javascript:alert(1)"), null);
  assert.equal(isValidHttpUrl("https://user:pass@example.com"), null);

  const orderNo = makeOrderNo(Date.UTC(2026, 11, 3, 12, 0, 0), "ABCD");
  assert.equal(orderNo, "TB-20261203-ABCD");
});

test("正式付款默认使用新域名，本地模拟仍可使用本机地址", () => {
  const official = new Request("https://usetoolbox.link/api/account/orders/example/checkout");
  const local = new Request("http://127.0.0.1:4177/api/account/orders/example/checkout");
  assert.equal(checkoutOriginAllowed({ TOOLBOX_PAYMENT_MODE: "live" }, official), true);
  assert.equal(checkoutOriginAllowed({ TOOLBOX_PAYMENT_MODE: "live" }, local), false);
  assert.equal(checkoutOriginAllowed({ TOOLBOX_PAYMENT_MODE: "mock" }, local), true);
  const override = { TOOLBOX_PAYMENT_MODE: "live", SITE_URL: "https://checkout.example.test" };
  assert.equal(checkoutOriginAllowed(override, new Request(override.SITE_URL)), true);
});

test("流量日期和新订单号在 UTC 午夜换日", () => {
  const originalTimeZone = process.env.TZ;
  process.env.TZ = "Asia/Shanghai";
  try {
    const midnight = Date.parse("2026-12-05T00:00:00Z");
    assert.equal(dayKey(midnight - 1), "2026-12-04");
    assert.equal(dayKey(midnight), "2026-12-05");
    assert.deepEqual(recentDayKeys(2, midnight), ["2026-12-04", "2026-12-05"]);
    assert.equal(makeOrderNo(midnight - 1, "ABCD"), "TB-20261204-ABCD");
    assert.equal(makeOrderNo(midnight, "ABCD"), "TB-20261205-ABCD");
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  }
});
