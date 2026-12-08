import { CREDENTIAL_RULE, type AuthUser, type Role } from "../../shared/types";
import { buildClearSessionCookie, createSession, deleteSession, hashPassword, setSessionRoleOverride, verifyPassword } from "../auth";
import { addAuditLog } from "../db";
import { getPaymentMode } from "../payments";
import { credential } from "../../../lib/validation/credentials";
import { type Api, devToolsEnabled } from "../api-context";

export function registerAuthRoutes(app: Api) {
  app.get("/api/auth/me", (c) => {
    return c.json({
      user: c.get("auth")?.user || null,
      devTools: devToolsEnabled(c.env),
      paymentMode: getPaymentMode(c.env),
    });
  });

  app.post("/api/auth/login", async (c) => {
    let body: { account?: string; password?: string } | null = null;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "请求格式错误" }, 400);
    }

    const account = typeof body?.account === "string" ? body.account : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!credential.safeParse(account).success) {
      return c.json({ error: `账号${CREDENTIAL_RULE}。` }, 400);
    }
    if (!credential.safeParse(password).success) {
      return c.json({ error: `密码${CREDENTIAL_RULE}。` }, 400);
    }

    type UserRow = { id: string; account: string; receipt_email: string | null; password_hash: string; role: Role };
    const existing = await c.env.DB
      .prepare("SELECT id, account, receipt_email, password_hash, role FROM users WHERE account = ? LIMIT 1")
      .bind(account)
      .first<UserRow>();

    let user: AuthUser;
    if (!existing) {
      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      const result = await c.env.DB
        .prepare("INSERT INTO users (id, account, password_hash, role, created_at) VALUES (?, ?, ?, 'user', ?) ON CONFLICT (account) DO NOTHING")
        .bind(id, account, passwordHash, Date.now())
        .run();
      if (result.meta.changes === 0) return c.json({ error: "账号已注册，请重新登录。" }, 409);
      await addAuditLog(c.env.DB, account, "账号注册", account, "普通用户");
      user = { id, account, receiptEmail: null, role: "user", baseRole: "user" };
    } else {
      const valid = await verifyPassword(password, existing.password_hash);
      if (!valid) {
        return c.json({ error: "密码错误，请重新输入。" }, 401);
      }
      user = { id: existing.id, account: existing.account, receiptEmail: existing.receipt_email, role: existing.role, baseRole: existing.role };
    }

    const session = await createSession(c.env.DB, c.req.raw, user.id);
    c.header("Set-Cookie", session.cookie);
    return c.json({ user, isNew: !existing });
  });

  app.post("/api/auth/logout", async (c) => {
    await deleteSession(c.env.DB, c.req.raw);
    c.header("Set-Cookie", buildClearSessionCookie(c.req.raw));
    return c.json({ ok: true });
  });

  app.post("/api/auth/dev-role", async (c) => {
    if (!devToolsEnabled(c.env)) {
      return c.json({ error: "仅开发环境支持切换演示角色。" }, 403);
    }
    const auth = c.get("auth");
    if (!auth?.user) return c.json({ error: "请先登录。" }, 401);
    let body: { role?: string } | null = null;
    try {
      body = await c.req.json();
    } catch {
      body = null;
    }
    const nextRole: Role = body?.role === "admin" ? "admin" : "user";
    await setSessionRoleOverride(c.env.DB, auth.tokenHash, nextRole);
    return c.json({ user: { ...auth.user, role: nextRole } });
  });
}
