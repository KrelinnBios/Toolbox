import { type PublicBootstrap } from "../../shared/types";
import { getSettings, listPublicSites, recordMetric } from "../db";
import { getPaymentMode } from "../payments";
import { type Api, devToolsEnabled } from "../api-context";

export function registerPublicRoutes(app: Api) {
  app.get("/api/public/bootstrap", async (c) => {
    const [settings, sites] = await Promise.all([
      getSettings(c.env.DB),
      listPublicSites(c.env.DB),
    ]);
    const payload: PublicBootstrap = {
      user: c.get("auth")?.user || null,
      settings,
      paymentMode: getPaymentMode(c.env),
      devTools: devToolsEnabled(c.env),
      sites,
    };
    c.header("Cache-Control", "no-store");
    return c.json(payload);
  });

  app.post("/api/public/track", async (c) => {
    let body: { id?: string; kind?: string } | null = null;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "无效请求体" }, 400);
    }
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const kind = body?.kind === "click" ? "click" : body?.kind === "view" ? "view" : null;
    if (!id || !kind) return c.json({ ok: false }, 400);
    await recordMetric(c.env.DB, id, kind);
    return c.json({ ok: true });
  });
}
