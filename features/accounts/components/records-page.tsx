import { Workspace } from "../../../components/layout/workspace";
import { requireSession } from "../../../lib/auth/session";
import { getWorkerBindings } from "../../../lib/database/cloudflare";
import { expireOverdueOrders, listApplications } from "../../../src/worker/db";
import { Records } from "./records";
import type { RouteQuery } from "../../../lib/auth/destination";

export async function RecordsPage({ path, mode, admin = false, searchParams }: {
  path: string; mode: "applications" | "review" | "orders"; admin?: boolean; searchParams?: Promise<RouteQuery>;
}) {
  const query = await searchParams;
  const [user, env] = await Promise.all([requireSession(path, admin, query), getWorkerBindings()]);
  await expireOverdueOrders(env.DB);
  const records = await listApplications(env.DB, admin ? undefined : user.id);
  const title = mode === "applications" ? "申请记录" : mode === "review" ? "审核管理" : "订单流水";
  const description = mode === "applications" ? "查看收录与推广申请进度，修改被驳回的申请或撤回待审核的申请。"
    : mode === "review" ? "统一审核网站收录与推广申请，支持按状态筛选或按订单号检索。" : "查看推广订单的金额、状态和收款时间。";
  return <Workspace user={user} devTools={env.TOOLBOX_DEV_TOOLS === "1"} active={path} title={title} description={description}
    actions={admin && mode === "orders" ? <a className="prototype-button" href="/api/admin/orders/csv" download>导出对账 CSV</a> : null}>
    <Records records={records} user={user} view={mode} initialNow={Date.now()}
      initialView={typeof query?.view === "string" ? query.view : undefined}
      verifyId={!admin && typeof query?.verify_order === "string" ? query.verify_order : undefined}
      devTools={env.TOOLBOX_DEV_TOOLS === "1"} />
  </Workspace>;
}
