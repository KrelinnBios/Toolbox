import { handleDodoWebhook } from "../payments";
import { type Api } from "../api-context";

export function registerWebhooksRoutes(app: Api) {
  app.post("/api/webhooks/dodo", async (c) => {
    try {
      const rawBody = await c.req.text();
      const res = await handleDodoWebhook(c.env, c.env.DB, rawBody, c.req.raw.headers);
      return c.json({ ok: true, ...res });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : "Webhook 验证失败" }, 400);
    }
  });
}
