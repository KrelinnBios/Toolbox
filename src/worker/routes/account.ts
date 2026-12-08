import { resourceGroups } from "../../../features/resources/services/catalog";
import { isValidHttpUrl, makeOrderNo, normalizeSiteGroup, parseTrendDays, promotionExpiresAt, PROMOTION_MONTH_OPTIONS } from "../../shared/types";
import { addAuditLog, buildAnalyticsPayload, getApplicationById, getSettings, listApplications } from "../db";
import { PaymentConfigError, checkoutOriginAllowed, createDodoCheckout, getPaymentMode, verifyDodoOrder } from "../payments";
import { type Api, requireUser } from "../api-context";

export function registerAccountRoutes(app: Api) {
  app.get("/api/account/applications", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    const applications = await listApplications(c.env.DB, userOrRes.id);
    return c.json({ applications });
  });

  app.post("/api/account/applications", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    let body: {
      id?: string;
      name?: string;
      url?: string;
      desc?: string;
      category?: string;
      group?: string | null;
      placement?: string;
      months?: number;
    } | null = null;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "请求参数错误" }, 400);
    }

    const settings = await getSettings(c.env.DB);
    const name = String(body?.name || "").trim().slice(0, settings.nameMaxLen);
    const desc = String(body?.desc || "").trim().slice(0, settings.descMaxLen);
    const rawUrl = String(body?.url || "").trim();
    const category = String(body?.category || "").trim();
    const placement = body?.placement;
    const requestedMonths = Number(body?.months);
    const months = PROMOTION_MONTH_OPTIONS.includes(requestedMonths) ? requestedMonths : 1;

    if (!name || !desc || !category) {
      return c.json({ error: "请完整填写网站名称、描述与所属分类。" }, 400);
    }
    const parsedUrl = isValidHttpUrl(rawUrl);
    if (!parsedUrl) {
      return c.json({ error: "请输入有效的 HTTP 或 HTTPS 网址。" }, 400);
    }
    if (placement !== "home" && placement !== "free") {
      return c.json({ error: "请选择首页推广或免费收录。" }, 400);
    }

    const existing = body?.id ? await getApplicationById(c.env.DB, String(body.id)) : null;
    if (body?.id && (!existing || existing.userId !== userOrRes.id)) {
      return c.json({ error: "未找到对应申请记录。" }, 404);
    }
    if (existing && existing.status !== "rejected") {
      return c.json({ error: "仅已驳回的申请支持修改重提。" }, 400);
    }
    const submittedGroup = body?.group === undefined && existing?.category === category ? existing.group : body?.group ?? null;
    if (submittedGroup !== null && typeof submittedGroup !== "string") {
      return c.json({ error: "请选择所属分类内的细分小组。" }, 400);
    }
    const group = normalizeSiteGroup(category, submittedGroup);
    if (group !== null && !resourceGroups(category).includes(group)) {
      return c.json({ error: "请选择所属分类内的细分小组。" }, 400);
    }

    const unitCents = placement === "home" ? Math.round(settings.homeMonthly * 100) : 0;
    const totalCents = unitCents * (placement === "free" ? 1 : months);
    const now = Date.now();

    if (existing) {
      const result = await c.env.DB
        .prepare(
          `UPDATE applications
           SET name = ?, url = ?, desc = ?, category = ?, category_group = ?, placement = ?, months = ?,
               unit_price_cents = ?, total_cents = ?, status = 'review', note = '',
               pay_by = NULL, checkout_id = NULL, checkout_url = NULL, updated_at = ?
           WHERE id = ? AND user_id = ? AND status = 'rejected'`
        )
        .bind(
          name, parsedUrl.href, desc, category, group, placement, months,
          unitCents, totalCents, now, existing.id, userOrRes.id
        )
        .run();
      if (!result.meta.changes) return c.json({ error: "申请状态已变化，请刷新后重试。" }, 409);
      await addAuditLog(c.env.DB, userOrRes.account, "重新提交", name, `${placement} · ${existing.orderNo}`);
      const updated = await getApplicationById(c.env.DB, existing.id);
      return c.json({ application: updated });
    }

    const id = crypto.randomUUID();
    const orderNo = makeOrderNo(now);
    await c.env.DB
      .prepare(
        `INSERT INTO applications (
          id, order_no, user_id, name, url, desc, category, category_group, placement, months,
          unit_price_cents, total_cents, currency, status, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'review', '', ?, ?)`
      )
      .bind(
        id, orderNo, userOrRes.id, name, parsedUrl.href, desc, category, group, placement, months,
        unitCents, totalCents, now, now
      )
      .run();
    await addAuditLog(c.env.DB, userOrRes.account, "提交审核", name, `${placement} · ${orderNo}`);
    const created = await getApplicationById(c.env.DB, id);
    return c.json({ application: created }, 201);
  });

  app.delete("/api/account/applications/:id", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord || appRecord.userId !== userOrRes.id) {
      return c.json({ error: "未找到对应申请记录。" }, 404);
    }
    if (appRecord.status !== "review") {
      return c.json({ error: "仅待审核状态的申请可撤回。" }, 400);
    }
    await c.env.DB.prepare("DELETE FROM applications WHERE id = ? AND user_id = ?").bind(appRecord.id, userOrRes.id).run();
    await addAuditLog(c.env.DB, userOrRes.account, "撤回申请", appRecord.name, appRecord.orderNo);
    return c.json({ ok: true });
  });

  app.post("/api/account/orders/:id/checkout", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord || appRecord.userId !== userOrRes.id) {
      return c.json({ error: "未找到订单。" }, 404);
    }
    if (appRecord.status !== "payment" || appRecord.placement === "free") {
      return c.json({ error: "当前订单不可发起付款或已过期。" }, 400);
    }
    if (!checkoutOriginAllowed(c.env, c.req.raw)) {
      return c.json({ error: "正式收款仅允许在正式域名下发起。" }, 403);
    }

    let body: { receiptEmail?: string } | null = null;
    try {
      body = await c.req.json();
    } catch {
      body = null;
    }
    const receiptEmail = typeof body?.receiptEmail === "string"
      ? body.receiptEmail.trim()
      : appRecord.receiptEmail ?? userOrRes.receiptEmail ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(receiptEmail)) {
      return c.json({ error: "请输入有效的收据接收邮箱。" }, 400);
    }
    const mode = getPaymentMode(c.env);
    if (mode === "mock") {
      const payMethod = "Dodo Payments（模拟）";
      const now = Date.now();
      const expiresAt = promotionExpiresAt(now, appRecord.months);
      await c.env.DB
        .prepare(
          `UPDATE applications
           SET status = 'live', pay_method = ?, receipt_email = ?, paid_at = ?, expires_at = ?, updated_at = ?
           WHERE id = ? AND status = 'payment'`
        )
        .bind(payMethod, receiptEmail, now, expiresAt, now, appRecord.id)
        .run();
      await addAuditLog(
        c.env.DB,
        userOrRes.account,
        "付款上线",
        appRecord.name,
        `${payMethod} · $${(appRecord.totalCents / 100).toFixed(2)}`
      );
      const updated = await getApplicationById(c.env.DB, appRecord.id);
      return c.json({ mode: "mock", application: updated });
    }

    if (mode === "unconfigured") {
      return c.json({ error: "支付通道尚未配置，请联系管理员设置 Dodo Payments。" }, 503);
    }

    try {
      const origin = new URL(c.req.url).origin;
      const session = await createDodoCheckout(c.env, c.env.DB, appRecord, origin, receiptEmail);
      return c.json({ mode, checkoutUrl: session.checkoutUrl, checkoutId: session.checkoutId });
    } catch (err) {
      if (err instanceof PaymentConfigError) {
        return c.json({ error: err.message }, 503);
      }
      return c.json({ error: err instanceof Error ? err.message : "创建 Dodo 结账会话失败" }, 502);
    }
  });

  app.post("/api/account/orders/:id/verify", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    const appRecord = await getApplicationById(c.env.DB, c.req.param("id"));
    if (!appRecord || (appRecord.userId !== userOrRes.id && userOrRes.role !== "admin")) {
      return c.json({ error: "未找到订单。" }, 404);
    }
    try {
      const verified = await verifyDodoOrder(c.env, c.env.DB, appRecord);
      return c.json({ application: verified });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : "核验支付状态失败" }, 502);
    }
  });

  app.get("/api/account/traffic", async (c) => {
    const userOrRes = requireUser(c);
    if (userOrRes instanceof Response) return userOrRes;
    const days = parseTrendDays(c.req.query("days"));
    const payload = await buildAnalyticsPayload(c.env.DB, days, userOrRes.id);
    return c.json(payload);
  });
}
