import type { D1Database } from "@cloudflare/workers-types";
import type { Context, Hono } from "hono";
import type { AuthUser } from "../shared/types";

export interface Env {
  DB: D1Database;
  SITE_URL?: string;
  TOOLBOX_PAYMENT_MODE?: string;
  TOOLBOX_DEV_TOOLS?: string;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_PAYMENTS_WEBHOOK_KEY?: string;
  DODO_TEST_HOME_PRODUCT_ID?: string;
  DODO_LIVE_API_KEY?: string;
  DODO_LIVE_WEBHOOK_KEY?: string;
  DODO_LIVE_HOME_PRODUCT_ID?: string;
}

type Variables = {
  auth: { user: AuthUser; tokenHash: string } | null;
};

export type Api = Hono<{ Bindings: Env; Variables: Variables }>;

export function devToolsEnabled(env: Env): boolean {
  return env.TOOLBOX_DEV_TOOLS === "1";
}

export function requireUser(c: Context<{ Bindings: Env; Variables: Variables }>): AuthUser | Response {
  const auth = c.get("auth");
  if (!auth?.user) {
    return c.json({ error: "请先登录账户。" }, 401);
  }
  return auth.user;
}

export function requireAdmin(c: Context<{ Bindings: Env; Variables: Variables }>): AuthUser | Response {
  const userOrRes = requireUser(c);
  if (userOrRes instanceof Response) return userOrRes;
  if (userOrRes.role !== "admin") {
    return c.json({ error: "需要管理员权限。" }, 403);
  }
  return userOrRes;
}
