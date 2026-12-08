import { Workspace } from "../../../components/layout/workspace";
import { requireSession } from "../../../lib/auth/session";
import { getWorkerBindings } from "../../../lib/database/cloudflare";
import { buildAnalyticsPayload, expireOverdueOrders } from "../../../src/worker/db";
import { Traffic } from "./traffic";
import type { RouteQuery } from "../../../lib/auth/destination";

export async function TrafficPage({ admin, searchParams }: { admin: boolean; searchParams?: Promise<RouteQuery> }) {
  const path = admin ? "/admin/account" : "/account/traffic";
  const query = await searchParams;
  const [user, env] = await Promise.all([requireSession(path, admin, query), getWorkerBindings()]);
  await expireOverdueOrders(env.DB);
  const initial = await buildAnalyticsPayload(env.DB, 7, admin ? undefined : user.id);
  return <Workspace user={user} devTools={env.TOOLBOX_DEV_TOOLS === "1"} active={path} title={admin ? "站点统计" : "流量统计"}
    description="查看已通过站点的曝光、点击和展示效果。">
    <Traffic admin={admin} initial={initial} initialNow={Date.now()} />
  </Workspace>;
}
