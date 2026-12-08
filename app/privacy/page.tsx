import { Workspace } from "../../components/layout/workspace";
import { siteContactEmail } from "../../config/site";
import { getSession } from "../../lib/auth/session";
import { publicMetadata } from "../../lib/seo/metadata";

export const dynamic = "force-dynamic";
export const metadata = { ...publicMetadata("隐私政策","了解 Toolbox 如何收集、保护和使用您的账号信息、订单数据与站点访问统计。","/privacy"),
  robots: { index: false, follow: false } };
export default async function Page() {
  const session = await getSession();
  return <Workspace active="/privacy" title="隐私政策" description="了解 Toolbox 如何收集、保护和使用您的账号信息、订单数据与站点访问统计。" user={session?.user}>
<article className="prototype-panel prototype-legal">
          <section className="prototype-legal-section">
            <h2>1. 我们收集的信息</h2>
            <ul>
              <li><strong>账号信息</strong>：登录或注册时提供的用户名及密码。</li>
              <li><strong>提交与订单记录</strong>：您提交的网站名称、网址、简介、所属分类和细分小组，以及对应的审核记录、订单号、付款状态与推广有效期。推广下架后，这些记录仍可用于查询账单与核对历史展示。</li>
              <li><strong>推广流量统计</strong>：记录站点的曝光和点击事件，按站点和日期汇总，供站长查看展示效果。</li>
              <li><strong>页面访问统计</strong>：网站使用 VibeCafé 汇总页面访问量。统计脚本在浏览器本地存储随机访客标识，用于统计访问次数。</li>
            </ul>
          </section>
          <section className="prototype-legal-section">
            <h2>2. 密码与会话安全</h2>
            <ul>
              <li>账号密码在服务端采用随机盐 PBKDF2-HMAC-SHA256 单向哈希后存储于 Cloudflare D1 数据库，平台不保存任何明文密码。</li>
              <li>登录状态通过服务端签发的 HttpOnly、SameSite=Lax Cookie 维持，前端脚本无法直接读取会话凭据。</li>
            </ul>
          </section>
          <section className="prototype-legal-section">
            <h2>3. 第三方支付与数据保管</h2>
            <p>线上结账由 Dodo Payments 处理。Toolbox 会将结账时填写的收据邮箱发送给 Dodo Payments，并保留交易编号、金额、币种、支付方式摘要及收据邮箱，用于付款确认、对账和收据查询。银行卡号、CVV 等支付卡信息由 Dodo Payments 处理。</p>
          </section>
          <section className="prototype-legal-section">
            <h2>4. 您的权利</h2>
            <p>您可随时在用户中心查看自己的申请与账单状态、退出登录销毁会话。如需注销账号或清除关联提交记录，请发邮件至
              {" "}<a className="prototype-record-url" href={`mailto:${siteContactEmail}`}>{siteContactEmail}</a> 向管理员提出申请。</p>
          </section>
        </article>
    </Workspace>;
}
