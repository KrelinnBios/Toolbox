import { MS_PER_DAY, parseTrendDays, sanitizeSettings } from "../../shared/types";
import { addAuditLog, buildAnalyticsPayload, getApplicationById, getSettings, listApplications, listAuditLogs, saveSettings, seedDemoData } from "../db";
import { type Api, requireAdmin, devToolsEnabled } from "../api-context";

export function registerAdminRoutes(app: Api) {
  app.get("/api/admin/overview", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const days = parseTrendDays(c.req.query("days"));
    const payload = await buildAnalyticsPayload(c.env.DB, days);
    return c.json(payload);
  });

  app.get("/api/admin/applications", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const applications = await listApplications(c.env.DB);
    return c.json({ applications });
  });

  app.post("/api/admin/applications/:id/review", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord) return c.json({ error: "未找到申请记录。" }, 404);
    if (appRecord.status !== "review") return c.json({ error: "仅待审核状态可操作。" }, 400);

    let body: { decision?: string; note?: string } | null = null;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "参数错误" }, 400);
    }

    const now = Date.now();
    if (body?.decision === "reject") {
      const note = String(body?.note || "").trim().slice(0, 200);
      if (!note) return c.json({ error: "驳回申请时请填写审核意见。" }, 400);
      await c.env.DB
        .prepare("UPDATE applications SET status = 'rejected', note = ?, updated_at = ? WHERE id = ?")
        .bind(note, now, appRecord.id)
        .run();
      await addAuditLog(c.env.DB, "管理员", "驳回申请", appRecord.name, note);
    } else if (appRecord.placement === "free") {
      await c.env.DB
        .prepare("UPDATE applications SET status = 'live', note = '', updated_at = ? WHERE id = ?")
        .bind(now, appRecord.id)
        .run();
      await addAuditLog(c.env.DB, "管理员", "通过免费收录", appRecord.name, appRecord.category);
    } else {
      const settings = await getSettings(c.env.DB);
      const payBy = now + settings.paymentHours * 60 * 60 * 1000;
      await c.env.DB
        .prepare("UPDATE applications SET status = 'payment', note = '', pay_by = ?, updated_at = ? WHERE id = ?")
        .bind(payBy, now, appRecord.id)
        .run();
      await addAuditLog(c.env.DB, "管理员", "审核通过", appRecord.name, `保留 ${settings.paymentHours} 小时付款窗口`);
    }

    const updated = await getApplicationById(c.env.DB, appRecord.id);
    return c.json({ application: updated });
  });

  app.post("/api/admin/applications/:id/remove", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord) return c.json({ error: "未找到记录。" }, 404);
    await c.env.DB
      .prepare("UPDATE applications SET status = 'removed', updated_at = ? WHERE id = ?")
      .bind(Date.now(), appRecord.id)
      .run();
    await addAuditLog(c.env.DB, "管理员", "下架站点", appRecord.name, appRecord.orderNo);
    const updated = await getApplicationById(c.env.DB, appRecord.id);
    return c.json({ application: updated });
  });

  app.post("/api/admin/applications/:id/extend", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord || appRecord.status !== "live" || appRecord.placement !== "home") {
      return c.json({ error: "仅已上线推广支持延期。" }, 404);
    }
    let body: { days?: number } | null = null;
    try {
      body = await c.req.json();
    } catch {
      body = null;
    }
    const rawDays = Number(body?.days);
    const extendDays = Number.isFinite(rawDays) ? Math.min(365, Math.max(1, Math.round(rawDays))) : 30;
    const now = Date.now();
    const duration = extendDays * MS_PER_DAY;
    const result = await c.env.DB
      .prepare(
        `UPDATE applications
         SET expires_at = COALESCE(expires_at, ?) + ?, updated_at = ?
         WHERE id = ? AND status = 'live' AND (expires_at IS NULL OR expires_at > ?)`
      )
      .bind(now, duration, now, appRecord.id, now)
      .run();
    if (!result.meta.changes) return c.json({ error: "仅已上线且未到期的推广支持延期。" }, 409);
    await addAuditLog(c.env.DB, "管理员", "推广延期", appRecord.name, `延长 ${extendDays} 天展示期`);
    const updated = await getApplicationById(c.env.DB, appRecord.id);
    return c.json({ application: updated, days: extendDays });
  });

  app.get("/api/admin/orders/csv", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const all = await listApplications(c.env.DB);
    const paid = all.filter((a) => a.placement !== "free");
    const csvCell = (val: unknown) => `"${String(val ?? "").replaceAll('"', '""')}"`;
    const headers = ["订单号", "站点名称", "展位类型", "分类", "周期(月)", "金额(USD)", "支付方式", "状态", "提交时间"];
    const rows = paid.map((item) => [
      item.orderNo,
      item.name,
      "首页推广",
      item.category,
      item.months,
      (item.totalCents / 100).toFixed(2),
      item.payMethod || "-",
      item.status,
      new Date(item.createdAt).toISOString(),
    ].map(csvCell).join(","));
    const csv = `\ufeff${headers.map(csvCell).join(",")}\n${rows.join("\n")}`;

    await addAuditLog(c.env.DB, "管理员", "导出对账单", `${paid.length} 笔订单`, "CSV 格式");
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="toolbox-orders-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  });

  app.get("/api/admin/settings", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    const [settings, logs, userCountRow, appCountRow] = await Promise.all([
      getSettings(c.env.DB),
      listAuditLogs(c.env.DB, 20),
      c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM users").first<{ cnt: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM applications").first<{ cnt: number }>(),
    ]);
    return c.json({
      settings,
      logs,
      userCount: Number(userCountRow?.cnt || 0),
      applicationCount: Number(appCountRow?.cnt || 0),
    });
  });

  app.put("/api/admin/settings", async (c) => {
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    let body: Record<string, unknown> | null = null;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "参数错误" }, 400);
    }
    const saved = await saveSettings(c.env.DB, sanitizeSettings(body));
    await addAuditLog(
      c.env.DB,
      "管理员",
      "修改系统设置",
      `席位 ${saved.homeSlots}/${saved.categorySlots}`,
      `标题 ${saved.nameMaxLen} 字 · 描述 ${saved.descMaxLen} 字`
    );
    return c.json({ settings: saved });
  });

  app.post("/api/admin/dev/seed", async (c) => {
    if (!devToolsEnabled(c.env)) return c.json({ error: "仅开发环境可用" }, 403);
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    await seedDemoData(c.env.DB, adminOrRes.id, adminOrRes.account, adminOrRes.receiptEmail);
    return c.json({ ok: true });
  });

  app.post("/api/admin/dev/clear", async (c) => {
    if (!devToolsEnabled(c.env)) return c.json({ error: "仅开发环境可用" }, 403);
    const adminOrRes = requireAdmin(c);
    if (adminOrRes instanceof Response) return adminOrRes;
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM site_metrics_daily"),
      c.env.DB.prepare("DELETE FROM applications"),
      c.env.DB.prepare("DELETE FROM payment_events"),
    ]);
    await addAuditLog(c.env.DB, "管理员", "清空申请记录", "全部申请与订单", "后台维护清空");
    return c.json({ ok: true });
  });
}
