import type { D1Database } from "@cloudflare/workers-types";
import DodoPayments from "dodopayments";
import { siteOrigin } from "../../config/site";
import { promotionExpiresAt, type ApplicationRecord, type PaymentMode } from "../shared/types";
import type { Env } from "./api-context";
import { addAuditLog, getApplicationById } from "./db";

export class PaymentConfigError extends Error {}

export function getPaymentMode(env: Env): PaymentMode {
  const raw = env.TOOLBOX_PAYMENT_MODE?.trim().toLowerCase();
  if (raw === "mock" || raw === "test" || raw === "live") return raw;
  return "unconfigured";
}

export function checkoutOriginAllowed(env: Env, request: Request): boolean {
  if (getPaymentMode(env) !== "live") return true;
  try {
    const site = new URL(env.SITE_URL || siteOrigin);
    const current = new URL(request.url);
    return site.protocol === "https:" && current.origin === site.origin;
  } catch {
    return false;
  }
}

export function dodoProductId(env: Env, placement: ApplicationRecord["placement"]): string | null {
  const mode = getPaymentMode(env);
  if (placement !== "home") return null;
  if (mode === "test") {
    return env.DODO_TEST_HOME_PRODUCT_ID?.trim() || null;
  }
  if (mode === "live") {
    const home = env.DODO_LIVE_HOME_PRODUCT_ID?.trim() || "";
    return /^pdt_[A-Za-z0-9]+$/.test(home) ? home : null;
  }
  return null;
}

export function createDodoClient(env: Env, webhook = false): DodoPayments {
  const mode = getPaymentMode(env);
  if (mode !== "test" && mode !== "live") {
    throw new PaymentConfigError("当前未启用 Dodo Payments 支付模式");
  }
  const bearerToken = (mode === "live" ? env.DODO_LIVE_API_KEY : env.DODO_PAYMENTS_API_KEY)?.trim();
  const webhookKey = webhook
    ? (mode === "live" ? env.DODO_LIVE_WEBHOOK_KEY : env.DODO_PAYMENTS_WEBHOOK_KEY)?.trim()
    : undefined;
  if (!bearerToken || (webhook && !webhookKey)) {
    throw new PaymentConfigError("Dodo Payments 密钥尚未配置完整");
  }
  return new DodoPayments({
    bearerToken,
    webhookKey,
    environment: mode === "live" ? "live_mode" : "test_mode",
  });
}

export async function createDodoCheckout(
  env: Env,
  db: D1Database,
  app: ApplicationRecord,
  origin: string,
  receiptEmail: string
): Promise<{ checkoutUrl: string; checkoutId: string }> {
  const productId = dodoProductId(env, app.placement);
  if (!productId) {
    throw new PaymentConfigError("未配置对应推广展位的 Dodo 商品 ID");
  }
  const client = createDodoClient(env);
  const { price } = await client.products.retrieve(productId);
  if (price.type !== "one_time_price" || price.pay_what_you_want ||
      price.currency !== app.currency || price.price !== app.unitPriceCents) {
    throw new PaymentConfigError("Dodo Payments 商品的价格或币种与订单不一致，请联系管理员。");
  }
  const session = await client.checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity: app.months }],
    billing_currency: price.currency,
    feature_flags: { allow_currency_selection: false },
    customer: { email: receiptEmail },
    return_url: `${origin}/account?verify_order=${encodeURIComponent(app.id)}`,
    metadata: {
      toolbox_application_id: app.id,
      toolbox_order_no: app.orderNo,
      toolbox_placement: app.placement,
      toolbox_months: String(app.months),
      toolbox_amount_cents: String(app.totalCents),
      toolbox_currency: app.currency,
    },
  });

  if (!session.checkout_url || !session.session_id) {
    throw new Error("Dodo 未返回有效结账链接");
  }

  await db
    .prepare("UPDATE applications SET checkout_id = ?, checkout_url = ?, receipt_email = ?, updated_at = ? WHERE id = ?")
    .bind(session.session_id, session.checkout_url, receiptEmail, Date.now(), app.id)
    .run();

  return { checkoutUrl: session.checkout_url, checkoutId: session.session_id };
}

export async function verifyDodoOrder(
  env: Env,
  db: D1Database,
  app: ApplicationRecord,
  confirmation?: { paymentId: string; timestamp: string }
): Promise<ApplicationRecord> {
  if (!app.checkoutId) return app;
  const mode = getPaymentMode(env);
  if (mode !== "test" && mode !== "live") return app;

  const client = createDodoClient(env);
  const session = await client.checkoutSessions.retrieve(app.checkoutId);
  if (session.id !== app.checkoutId) {
    throw new Error("Dodo 结账会话不匹配");
  }
  if (session.payment_status !== "succeeded" || !session.payment_id) {
    return app;
  }

  const payment = await client.payments.retrieve(session.payment_id);
  const cart = payment.product_cart;
  const meta = payment.metadata || {};
  const expectedProduct = dodoProductId(env, app.placement);
  const matches = payment.status === "succeeded"
    && payment.payment_id === session.payment_id
    && payment.checkout_session_id === app.checkoutId
    && payment.currency === app.currency
    && payment.total_amount === app.totalCents
    && (!expectedProduct || (Array.isArray(cart) && cart.length === 1 && cart[0].product_id === expectedProduct && cart[0].quantity === app.months))
    && meta.toolbox_application_id === app.id
    && meta.toolbox_order_no === app.orderNo;

  if (!matches) {
    throw new Error("Dodo 支付回执与订单明细不匹配");
  }

  if (payment.refund_status === "full" || payment.refund_status === "partial") {
    if (app.status === "live") {
      const result = await db
        .prepare("UPDATE applications SET status = 'removed', updated_at = ? WHERE id = ? AND status = 'live'")
        .bind(Date.now(), app.id)
        .run();
      if (result.meta.changes) await addAuditLog(db, "Dodo Webhook", "退款下架", app.name, app.orderNo);
    }
    return (await getApplicationById(db, app.id)) || app;
  }

  const resolvedDisputes = ["dispute_cancelled", "dispute_won"];
  if ((payment.disputes ?? []).some((d) => !resolvedDisputes.includes(d.dispute_status))) {
    return app;
  }

  if (app.status === "payment" || app.status === "expired") {
    const confirmedAt = confirmation?.paymentId === payment.payment_id ? confirmation.timestamp : undefined;
    const paidAt = [confirmedAt, payment.updated_at, payment.created_at]
      .map((value) => value && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? Date.parse(value) : NaN)
      .find(Number.isFinite);
    if (paidAt === undefined) throw new Error("Dodo Payments 未返回可核对的付款时间。");
    const expiresAt = promotionExpiresAt(paidAt, app.months);
    const now = Date.now();
    const status = expiresAt <= now ? "removed" : "live";
    const result = await db
      .prepare(
        `UPDATE applications
         SET status = ?, payment_id = ?, pay_method = 'Dodo Payments', paid_at = ?, expires_at = ?, updated_at = ?
         WHERE id = ? AND status IN ('payment', 'expired')`
      )
      .bind(status, payment.payment_id, paidAt, expiresAt, now, app.id)
      .run();
    if (result.meta.changes) {
      const action = status === "live" ? "付款上线" : "确认已到期推广付款";
      await addAuditLog(db, app.receiptEmail || "用户", action, app.name, `Dodo Payments · $${(app.totalCents / 100).toFixed(2)}`);
    }
  }

  return (await getApplicationById(db, app.id)) || app;
}

export async function handleDodoWebhook(
  env: Env,
  db: D1Database,
  rawBody: string,
  headers: Headers
): Promise<{ handled: boolean }> {
  const client = createDodoClient(env, true);
  const webhookHeaders = {
    "webhook-id": headers.get("webhook-id") || "",
    "webhook-signature": headers.get("webhook-signature") || "",
    "webhook-timestamp": headers.get("webhook-timestamp") || "",
  };
  const event = client.webhooks.unwrap(rawBody, { headers: webhookHeaders });
  const eventId = webhookHeaders["webhook-id"] || `${event.type}:${Date.now()}`;
  const existing = await db
    .prepare("SELECT event_id FROM payment_events WHERE event_id = ? LIMIT 1")
    .bind(eventId)
    .first<{ event_id: string }>();
  if (existing) return { handled: true };

  const data = event.data as { metadata?: Record<string, string> };
  const appId = data?.metadata?.toolbox_application_id;
  if (!appId) return { handled: false };

  const app = await getApplicationById(db, appId);
  if (!app) return { handled: false };

  if (app.checkoutId) {
    const confirmation = event.type === "payment.succeeded"
      ? { paymentId: event.data.payment_id, timestamp: event.timestamp }
      : undefined;
    await verifyDodoOrder(env, db, app, confirmation);
  }

  await db
    .prepare("INSERT OR IGNORE INTO payment_events (event_id, application_id, event_type, created_at) VALUES (?, ?, ?, ?)")
    .bind(eventId, app.id, event.type, Date.now())
    .run();

  return { handled: true };
}
