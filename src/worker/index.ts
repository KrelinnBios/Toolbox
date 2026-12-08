import { Hono } from "hono";
import { readSessionUser } from "./auth";
import { expireOverdueOrders } from "./db";
import type { Api } from "./api-context";
import { registerPublicRoutes } from "./routes/public";
import { registerAuthRoutes } from "./routes/auth";
import { registerAccountRoutes } from "./routes/account";
import { registerAdminRoutes } from "./routes/admin";
import { registerWebhooksRoutes } from "./routes/webhooks";

export type { Env } from "./api-context";

const app: Api = new Hono();

app.use("/api/*", async (c, next) => {
  await expireOverdueOrders(c.env.DB);
  const auth = await readSessionUser(c.env, c.req.raw);
  c.set("auth", auth);
  await next();
});

registerPublicRoutes(app);
registerAuthRoutes(app);
registerAccountRoutes(app);
registerAdminRoutes(app);
registerWebhooksRoutes(app);

export default app;
