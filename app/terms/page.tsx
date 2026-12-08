import { getSettings } from "../../src/worker/db";
import { getWorkerBindings } from "../../lib/database/cloudflare";
import { paidAmount } from "../../features/accounts/order-format";
import { Workspace } from "../../components/layout/workspace";
import { siteContactEmail } from "../../config/site";
import { getSession } from "../../lib/auth/session";
import { publicMetadata } from "../../lib/seo/metadata";
import { DAYS_PER_PROMOTION_MONTH } from "../../src/shared/types";

export const dynamic = "force-dynamic";
export const metadata = { ...publicMetadata("服务条款","使用 Toolbox 资源导航收录与商业推广服务前，请仔细阅读以下服务规则、付款说明与合规约定。","/terms"),
  robots: { index: false, follow: false } };
export default async function Page() {
  const settings = await getSettings((await getWorkerBindings()).DB);
  const session = await getSession();
  return <Workspace active="/terms" title="服务条款" description="使用 Toolbox 资源导航收录与商业推广服务前，请仔细阅读以下服务规则、付款说明与合规约定。" user={session?.user}>
<article className="prototype-panel prototype-legal">
          <section className="prototype-legal-section">
            <h2>1. 平台服务说明</h2>
            <p>Toolbox 提供精选在线工具导航与商业推广展示服务。提交免费收录或付费推广均需提供真实、合法、可稳定访问的目标网址及准确描述。</p>
          </section>
          <section className="prototype-legal-section">
            <h2>2. 审核与内容规范</h2>
            <ul>
              <li>不收录含恶意跳转、钓鱼诈骗、侵权盗版、色情低俗或违反适用法律法规的网站。</li>
              <li>管理员有权依据工具可用性、实用度与分类匹配度决定是否通过收录，并在必要时驳回并说明原因。</li>
              <li>站点上线后若长期无法访问或发生实质性内容违规变更，平台有权随时下架处理。</li>
            </ul>
          </section>
          <section className="prototype-legal-section">
            <h2>3. 展示位置与排序</h2>
            <ul>
              <li>免费收录审核通过后进入所选分类和细分小组。同组站点连续展示，按中文名称拼音或英文名称排序。</li>
              <li>首页推广同步展示在资源导航首页搜索栏下方及所属分类顶部。首页每组 {settings.homeSlots} 个，分类每组 {settings.categorySlots} 个。</li>
              <li>推广按付款上线时间从早到晚排列，新上线的推广排在已有推广之后。超出席位时，每 {6} 秒轮播一组。</li>
            </ul>
          </section>
          <section className="prototype-legal-section">
            <h2>4. 付费推广、计费与退款</h2>
            <ul>
              <li>首页推广默认为 {paidAmount(Math.round(settings.homeMonthly * 100))} / 月。线上付款由 Dodo Payments 处理。</li>
              <li>已付款的推广订单按 Dodo Payments 记录的付款时间（UTC）显示付款日期。付费推广审核通过后保留 {settings.paymentHours} 小时待付款窗口，超时未付款订单将自动过期。</li>
              <li>付款成功并经服务端校验后上线，以付款时间起算展示期，每月按 {DAYS_PER_PROMOTION_MONTH} 天计算。展示期满后，推广自动从首页和所属分类下架，账单和收据仍可查看。</li>
              <li>推广上线后，原则上不支持因主观原因发起的已消耗周期退款。如有异常重复扣款，请发邮件至
                {" "}<a className="prototype-record-url" href={`mailto:${siteContactEmail}`}>{siteContactEmail}</a> 核实。</li>
            </ul>
          </section>
        </article>
    </Workspace>;
}
