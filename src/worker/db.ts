import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import {
  DEFAULT_SETTINGS,
  dayKey,
  makeOrderNo,
  normalizeSiteGroup,
  recentDayKeys,
  sanitizeSettings,
  type AnalyticsPayload,
  type ApplicationRecord,
  type ApplicationStatus,
  type AuditLogEntry,
  type PlacementType,
  type PublicSiteItem,
  type SiteSettings,
  type TrendPoint,
  type TrendRangeDays,
} from "../shared/types";

type AppRow = {
  id: string;
  order_no: string;
  user_id: string;
  name: string;
  url: string;
  desc: string;
  category: string;
  category_group: string | null;
  placement: PlacementType;
  months: number;
  unit_price_cents: number;
  total_cents: number;
  currency: string;
  status: ApplicationStatus;
  note: string;
  pay_by: number | null;
  checkout_id: string | null;
  checkout_url: string | null;
  payment_id: string | null;
  pay_method: string | null;
  receipt_email: string | null;
  paid_at: number | null;
  expires_at: number | null;
  created_at: number;
  updated_at: number;
};

type MetricRow = {
  application_id: string;
  day: string;
  views: number;
  clicks: number;
};

const SETTINGS_KEY = "site_settings";

export async function getSettings(db: D1Database): Promise<SiteSettings> {
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = ? LIMIT 1")
    .bind(SETTINGS_KEY)
    .first<{ value: string }>();
  if (!row?.value) return { ...DEFAULT_SETTINGS };
  try {
    return sanitizeSettings(JSON.parse(row.value));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(db: D1Database, next: SiteSettings): Promise<SiteSettings> {
  const clean = sanitizeSettings(next);
  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(SETTINGS_KEY, JSON.stringify(clean), Date.now())
    .run();
  return clean;
}

export async function expireOverdueOrders(db: D1Database, now = Date.now()): Promise<boolean> {
  const res = await db
    .prepare(
      `UPDATE applications
       SET status = CASE status WHEN 'payment' THEN 'expired' ELSE 'removed' END, updated_at = ?
       WHERE (status = 'payment' AND pay_by <= ?)
          OR (status = 'live' AND placement = 'home' AND expires_at <= ?)`
    )
    .bind(now, now, now)
    .run();
  return Number(res.meta?.changes || 0) > 0;
}

async function attachMetrics(db: D1Database, rows: AppRow[]): Promise<ApplicationRecord[]> {
  if (!rows.length) return [];
  const days = recentDayKeys(7);
  const { results } = await db
    .prepare("SELECT application_id, day, views, clicks FROM site_metrics_daily")
    .all<MetricRow>();

  const totals = new Map<string, { views: number; clicks: number; byDay: Map<string, number> }>();
  for (const r of results) {
    let entry = totals.get(r.application_id);
    if (!entry) {
      entry = { views: 0, clicks: 0, byDay: new Map() };
      totals.set(r.application_id, entry);
    }
    entry.views += Number(r.views || 0);
    entry.clicks += Number(r.clicks || 0);
    entry.byDay.set(r.day, (entry.byDay.get(r.day) || 0) + Number(r.clicks || 0));
  }

  return rows.map((row) => {
    const m = totals.get(row.id);
    return {
      id: row.id,
      orderNo: row.order_no,
      userId: row.user_id,
      name: row.name,
      url: row.url,
      desc: row.desc,
      category: row.category,
      group: normalizeSiteGroup(row.category, row.category_group),
      placement: row.placement,
      months: Number(row.months || 1),
      unitPriceCents: Number(row.unit_price_cents || 0),
      totalCents: Number(row.total_cents || 0),
      currency: row.currency || "USD",
      status: row.status,
      note: row.note || "",
      payBy: row.pay_by,
      checkoutId: row.checkout_id,
      checkoutUrl: row.checkout_url,
      paymentId: row.payment_id,
      payMethod: row.pay_method,
      receiptEmail: row.receipt_email,
      paidAt: row.paid_at,
      expiresAt: row.expires_at,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
      metrics: {
        views: m?.views || 0,
        clicks: m?.clicks || 0,
        daily: days.map((d) => m?.byDay.get(d) || 0),
      },
    };
  });
}

export async function listApplications(db: D1Database, userId?: string): Promise<ApplicationRecord[]> {
  const query = userId
    ? db.prepare("SELECT * FROM applications WHERE user_id = ? ORDER BY created_at DESC").bind(userId)
    : db.prepare("SELECT * FROM applications ORDER BY created_at DESC");
  const { results } = await query.all<AppRow>();
  return attachMetrics(db, results);
}

export async function getApplicationById(db: D1Database, id: string): Promise<ApplicationRecord | null> {
  const row = await db.prepare("SELECT * FROM applications WHERE id = ? LIMIT 1").bind(id).first<AppRow>();
  if (!row) return null;
  const [wrapped] = await attachMetrics(db, [row]);
  return wrapped || null;
}

export async function listPublicSites(db: D1Database, now = Date.now()): Promise<PublicSiteItem[]> {
  const { results } = await db
    .prepare(
      `SELECT id, name, url, desc, category, category_group AS "group", placement, expires_at AS expiresAt
       FROM applications
       WHERE status = 'live'
         AND (placement <> 'home' OR expires_at IS NULL OR expires_at > ?)
       ORDER BY CASE WHEN placement = 'home' THEN COALESCE(paid_at, created_at) ELSE -created_at END, id`
    )
    .bind(now)
    .all<PublicSiteItem>();
  return results.map((site) => ({ ...site, group: normalizeSiteGroup(site.category, site.group) }));
}

export async function recordMetric(
  db: D1Database,
  applicationId: string,
  kind: "view" | "click",
  now = Date.now()
): Promise<void> {
  const app = await db
    .prepare("SELECT id FROM applications WHERE id = ? AND status = 'live' LIMIT 1")
    .bind(applicationId)
    .first<{ id: string }>();
  if (!app) return;

  const day = dayKey(now);
  const viewsInc = kind === "view" ? 1 : 0;
  const clicksInc = kind === "click" ? 1 : 0;
  await db
    .prepare(
      `INSERT INTO site_metrics_daily (application_id, day, views, clicks)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(application_id, day) DO UPDATE SET
         views = views + excluded.views,
         clicks = clicks + excluded.clicks`
    )
    .bind(applicationId, day, viewsInc, clicksInc)
    .run();
}

function shortDate(dayStr: string): string {
  const parts = dayStr.split("-");
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : dayStr;
}

export async function buildTrendSeries(
  db: D1Database,
  appIds: string[],
  days: TrendRangeDays,
  now = Date.now()
): Promise<{ trend: TrendPoint[]; total: number }> {
  const keys = recentDayKeys(days, now);
  const bucketSizes: Record<TrendRangeDays, number> = {
    7: 1,
    30: 3,
    60: 6,
    90: 10,
    180: 15,
  };
  const bucketSize = bucketSizes[days];

  const byDay = new Map<string, number>();
  if (appIds.length > 0) {
    const startDay = keys[0];
    const idSet = new Set(appIds);
    const { results } = await db
      .prepare("SELECT application_id, day, clicks FROM site_metrics_daily WHERE day >= ?")
      .bind(startDay)
      .all<{ application_id: string; day: string; clicks: number }>();

    for (const row of results) {
      if (!idSet.has(row.application_id)) continue;
      byDay.set(row.day, (byDay.get(row.day) || 0) + Number(row.clicks || 0));
    }
  }

  const trend: TrendPoint[] = [];
  let total = 0;
  for (let i = 0; i < keys.length; i += bucketSize) {
    const slice = keys.slice(i, i + bucketSize);
    let sum = 0;
    for (const k of slice) {
      sum += byDay.get(k) || 0;
    }
    total += sum;
    const first = shortDate(slice[0]);
    const last = shortDate(slice[slice.length - 1]);
    trend.push({
      label: bucketSize === 1 ? first : last,
      rangeLabel: bucketSize === 1 ? first : `${first} – ${last}`,
      value: sum,
    });
  }
  return { trend, total };
}

export async function buildAnalyticsPayload(
  db: D1Database,
  days: TrendRangeDays,
  userId?: string
): Promise<AnalyticsPayload> {
  const allApps = await listApplications(db, userId);
  const approved = allApps.filter((a) => a.status === "live" || a.status === "removed");
  const paidApproved = approved.filter((a) => a.placement === "home" && a.paidAt !== null);
  const pendingPayment = allApps.filter((a) => a.status === "payment" && a.placement !== "free");

  const { trend, total } = await buildTrendSeries(
    db,
    approved.map((a) => a.id),
    days
  );

  return {
    days,
    trend,
    trendTotal: total,
    applications: allApps,
    summary: {
      totalRevenueCents: paidApproved.reduce((s, a) => s + a.totalCents, 0),
      pendingRevenueCents: pendingPayment.reduce((s, a) => s + a.totalCents, 0),
      homePaidCount: paidApproved.length,
      pendingCount: pendingPayment.length,
      totalViews: approved.reduce((s, a) => s + a.metrics.views, 0),
      totalClicks: approved.reduce((s, a) => s + a.metrics.clicks, 0),
      approvedCount: approved.length,
      liveCount: approved.filter((a) => a.status === "live").length,
    },
  };
}

export async function addAuditLog(
  db: D1Database,
  actor: string,
  action: string,
  target: string,
  detail = ""
): Promise<void> {
  await db
    .prepare("INSERT INTO audit_logs (id, actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), actor, action, target, detail, Date.now())
    .run();
}

export async function listAuditLogs(db: D1Database, limit = 20): Promise<AuditLogEntry[]> {
  const { results } = await db
    .prepare("SELECT id, actor, action, target, detail, created_at AS time FROM audit_logs ORDER BY created_at DESC LIMIT ?")
    .bind(limit)
    .all<AuditLogEntry>();
  return results;
}

export async function seedDemoData(db: D1Database, ownerId: string, ownerAccount: string, receiptEmail: string | null): Promise<void> {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const homeUnitCents = Math.round((await getSettings(db)).homeMonthly * 100);

  await db.batch([
    db.prepare("DELETE FROM site_metrics_daily"),
    db.prepare("DELETE FROM applications"),
    db.prepare("DELETE FROM payment_events"),
    db.prepare("DELETE FROM audit_logs"),
  ]);

  const seeds: Array<{
    id: string;
    orderNo: string;
    name: string;
    url: string;
    desc: string;
    category: string;
    placement: PlacementType;
    months: number;
    unitPriceCents: number;
    totalCents: number;
    status: ApplicationStatus;
    note: string;
    payBy: number | null;
    payMethod: string | null;
    receiptEmail: string | null;
    paidAt: number | null;
    expiresAt: number | null;
    createdAt: number;
    recent7: number[];
    baseDaily: number;
  }> = [
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 3 * day, "PF01"),
      name: "PixelForge 矢量工坊",
      url: "https://example.com/pixelforge",
      desc: "浏览器端 SVG 编辑与导出工具，适合快速制作界面图标和封面。",
      category: "image-editing",
      placement: "home",
      months: 1,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents,
      status: "live",
      note: "",
      payBy: null,
      payMethod: "Dodo Payments（模拟）",
      receiptEmail,
      paidAt: now - 3 * day + 25 * 60 * 1000,
      expiresAt: now + 27 * day,
      createdAt: now - 3 * day,
      recent7: [34, 41, 39, 48, 52, 46, 52],
      baseDaily: 38,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 2 * day, "CM02"),
      name: "ColorMint 调色板",
      url: "https://example.com/colormint",
      desc: "AI 辅助品牌配色与渐变生成器，一键导出 CSS 变量与色卡。",
      category: "image-editing",
      placement: "home",
      months: 3,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents * 3,
      status: "live",
      note: "",
      payBy: null,
      payMethod: "Dodo Payments（模拟）",
      receiptEmail,
      paidAt: now - 2 * day + 40 * 60 * 1000,
      expiresAt: now + 88 * day,
      createdAt: now - 2 * day,
      recent7: [28, 33, 31, 36, 40, 38, 42],
      baseDaily: 30,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 28 * 60 * 60 * 1000, "CG03"),
      name: "CropGrid 批量裁剪",
      url: "https://example.com/cropgrid",
      desc: "本地批量缩放、裁切并压缩社交媒体封面，不上传原始图片。",
      category: "image-editing",
      placement: "home",
      months: 1,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents,
      status: "live",
      note: "",
      payBy: null,
      payMethod: "Dodo Payments（模拟）",
      receiptEmail,
      paidAt: now - 27 * 60 * 60 * 1000,
      expiresAt: now + 29 * day,
      createdAt: now - 28 * 60 * 60 * 1000,
      recent7: [16, 20, 22, 25, 24, 27, 30],
      baseDaily: 20,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 20 * 60 * 60 * 1000, "MF04"),
      name: "MockFrame 样机生成",
      url: "https://example.com/mockframe",
      desc: "拖拽网页截图快速生成桌面与移动端立体设备展示样机。",
      category: "image-editing",
      placement: "home",
      months: 1,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents,
      status: "live",
      note: "",
      payBy: null,
      payMethod: "Dodo Payments（模拟）",
      receiptEmail,
      paidAt: now - 19 * 60 * 60 * 1000,
      expiresAt: now + 29 * day,
      createdAt: now - 20 * 60 * 60 * 1000,
      recent7: [11, 14, 15, 16, 17, 18, 18],
      baseDaily: 14,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 16 * 60 * 60 * 1000, "DS05"),
      name: "DocSnap 轻量转换",
      url: "https://example.com/docsnap",
      desc: "无需上传云端，在本地完成常见文档与图片批量格式转换。",
      category: "file-tools",
      placement: "home",
      months: 3,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents * 3,
      status: "payment",
      note: "",
      payBy: now + 18 * 60 * 60 * 1000,
      payMethod: null,
      receiptEmail: null,
      paidAt: null,
      expiresAt: null,
      createdAt: now - 16 * 60 * 60 * 1000,
      recent7: [],
      baseDaily: 0,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 2 * 60 * 60 * 1000, "NP06"),
      name: "NotePulse 阅读清单",
      url: "https://example.com/notepulse",
      desc: "极简长文摘录与离线阅读工具，支持一键导出 Markdown。",
      category: "ebooks",
      placement: "home",
      months: 1,
      unitPriceCents: homeUnitCents,
      totalCents: homeUnitCents,
      status: "review",
      note: "",
      payBy: null,
      payMethod: null,
      receiptEmail: null,
      paidAt: null,
      expiresAt: null,
      createdAt: now - 2 * 60 * 60 * 1000,
      recent7: [],
      baseDaily: 0,
    },
    {
      id: crypto.randomUUID(),
      orderNo: makeOrderNo(now - 5 * day, "TP07"),
      name: "TinyPing 延迟测速",
      url: "https://example.com/tinyping",
      desc: "多节点网络连通性与 DNS 响应测试面板。",
      category: "network-testing",
      placement: "free",
      months: 1,
      unitPriceCents: 0,
      totalCents: 0,
      status: "rejected",
      note: "站点描述过短，请补充支持的检测协议与节点范围后重提。",
      payBy: null,
      payMethod: null,
      receiptEmail: null,
      paidAt: null,
      expiresAt: null,
      createdAt: now - 5 * day,
      recent7: [],
      baseDaily: 0,
    },
  ];

  const statements: D1PreparedStatement[] = [];
  const insertApp = db.prepare(
    `INSERT INTO applications (
      id, order_no, user_id, name, url, desc, category, placement, months,
      unit_price_cents, total_cents, currency, status, note, pay_by,
      pay_method, receipt_email, paid_at, expires_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const s of seeds) {
    statements.push(
      insertApp.bind(
        s.id, s.orderNo, ownerId, s.name, s.url, s.desc, s.category, s.placement, s.months,
        s.unitPriceCents, s.totalCents, s.status, s.note, s.payBy,
        s.payMethod, s.receiptEmail, s.paidAt, s.expiresAt, s.createdAt, now
      )
    );
  }

  // 为 4 个已上线推广站点写入近 180 天示例统计，便于 7/30/60/90/180 天折线图切换。
  const keys180 = recentDayKeys(180, now);
  const insertMetric = db.prepare(
    "INSERT INTO site_metrics_daily (application_id, day, views, clicks) VALUES (?, ?, ?, ?)"
  );
  for (const s of seeds) {
    if (!s.recent7.length) continue;
    for (let idx = 0; idx < keys180.length; idx++) {
      const fromEnd = keys180.length - 1 - idx;
      let clicks: number;
      if (fromEnd < 7) {
        clicks = s.recent7[6 - fromEnd];
      } else {
        const wave = ((idx * 7 + s.baseDaily) % 11) - 4;
        const growth = 0.65 + (idx / keys180.length) * 0.35;
        clicks = Math.max(4, Math.round(s.baseDaily * growth + wave));
      }
      const views = clicks * 14 + (idx % 9);
      statements.push(insertMetric.bind(s.id, keys180[idx], views, clicks));
    }
  }

  const insertLog = db.prepare(
    "INSERT INTO audit_logs (id, actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  statements.push(
    insertLog.bind(crypto.randomUUID(), ownerAccount, "提交审核", "NotePulse 阅读清单", "首页推广 · 1 个月", now - 2 * 60 * 60 * 1000),
    insertLog.bind(crypto.randomUUID(), "管理员", "审核通过", "DocSnap 轻量转换", "生成待付款订单 TB-...-DS05", now - 16 * 60 * 60 * 1000),
    insertLog.bind(crypto.randomUUID(), ownerAccount, "付款上线", "MockFrame 样机生成", `Dodo Payments（模拟） · $${(homeUnitCents / 100).toFixed(2)}`, now - 19 * 60 * 60 * 1000),
    insertLog.bind(crypto.randomUUID(), "管理员", "驳回申请", "TinyPing 延迟测速", "站点描述过短", now - 5 * day + 60 * 60 * 1000)
  );

  // 分批执行避免单次 batch 参数过多。
  const chunkSize = 80;
  for (let i = 0; i < statements.length; i += chunkSize) {
    await db.batch(statements.slice(i, i + chunkSize));
  }
}
