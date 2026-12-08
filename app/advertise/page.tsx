import { Workspace } from "../../components/layout/workspace";
import { siteContactEmail } from "../../config/site";
import { resourceCatalog } from "../../data/resources";
import { ApplicationForm } from "../../features/accounts/components/application-form";
import { LoginEntry } from "../../features/accounts/components/login-entry";
import { routeWithQuery, type RouteQuery } from "../../lib/auth/destination";
import { resourceGroups } from "../../features/resources/services/catalog";
import { getSession } from "../../lib/auth/session";
import { getWorkerBindings } from "../../lib/database/cloudflare";
import { publicMetadata } from "../../lib/seo/metadata";
import { getApplicationById, getSettings } from "../../src/worker/db";

export const dynamic = "force-dynamic";
export const metadata = { ...publicMetadata("提交网站", "填写网站资料，申请免费收录或首页推广。", "/advertise"),
  robots: { index: false, follow: false } };

export default async function Advertise({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  const [query, { DB, TOOLBOX_DEV_TOOLS }, session] = await Promise.all([searchParams, getWorkerBindings(), getSession()]);
  const applicationId = query.application ?? query.edit;
  const canApply = session?.user.role === "user";
  const applyUrl = routeWithQuery("/advertise", query) + "#apply";
  const [settings, existing] = await Promise.all([
    getSettings(DB), typeof applicationId === "string" && canApply ? getApplicationById(DB, applicationId) : null,
  ]);
  const initial = existing?.userId === session?.user.id && existing?.status === "rejected" ? existing : undefined;
  const steps = [
    ["填写资料", "填写网站资料，选择免费收录或首页推广。"],
    ["人工审核", "查看申请进度，驳回时会说明原因。"],
    ["推广付款", `首页推广每月 $${settings.homeMonthly.toFixed(2)}，审核通过后 ${settings.paymentHours} 小时内付款。`],
    ["上线展示", "免费收录进入所属分类，首页推广同步展示在首页和所属分类。"],
  ];
  return <Workspace user={session?.user} devTools={TOOLBOX_DEV_TOOLS === "1"} active="/advertise" loginNext={applyUrl}
    title={canApply ? "提交网站" : "商业合作"}
    description={canApply ? "填写网站资料，选择免费收录或首页推广，提交前可查看卡片预览。"
      : `提交网站申请免费收录或首页推广。付费申请审核通过后保留 ${settings.paymentHours} 小时付款窗口。`}>
    <ol className="toolbox-flow">
      {steps.map(([title, desc], index) => <li key={title}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <div><strong>{title}</strong><p>{desc}</p></div></li>)}
    </ol>
    {canApply ? <ApplicationForm settings={settings} initial={initial} initialPlacement={query.placement === "free" ? "free" : "home"}
      categories={resourceCatalog.map(({ id, label }) => ({ id, label, groups: resourceGroups(id) }))} />
      : !session && <section id="apply" className="prototype-panel">
        <LoginEntry className="prototype-button primary" label="登录后提交网站" next={applyUrl} openOnApply />
      </section>}
    <p className="prototype-meta">合作联系 <a className="prototype-record-url" href={`mailto:${siteContactEmail}`}>{siteContactEmail}</a></p>
  </Workspace>;
}
