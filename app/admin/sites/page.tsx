import { Workspace } from "../../../components/layout/workspace";
import { AdminSites } from "../../../features/administration/components/sites";
import { requireSession } from "../../../lib/auth/session";
import type { RouteQuery } from "../../../lib/auth/destination";
import { getWorkerBindings } from "../../../lib/database/cloudflare";
import { expireOverdueOrders, listApplications } from "../../../src/worker/db";

const path = "/admin/sites";
export const dynamic = "force-dynamic";
export const metadata = { title: "站点收录" };
export default async function Page({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  const query = await searchParams;
  const [user, env] = await Promise.all([requireSession(path, true, query), getWorkerBindings()]);
  await expireOverdueOrders(env.DB);
  const initial = await listApplications(env.DB);
  return <Workspace user={user} devTools={env.TOOLBOX_DEV_TOOLS === "1"} active={path} title="站点收录"
    description="查看收录站点，管理首页推广排期和站点下架。">
    <AdminSites initial={initial} onlyPromotions={query.view === "promotions"} initialNow={Date.now()} />
  </Workspace>;
}
