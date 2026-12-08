import { resourceCatalog } from "../../../data/resources";
import { promotionExpiresAt, type ApplicationRecord } from "../../../src/shared/types";
import { paidAmount, utcTime } from "../order-format";

const date = new Intl.DateTimeFormat("zh-CN", {timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit"});

export function Receipt({item}:{item: ApplicationRecord}) {
  const paid = item.paidAt ?? item.createdAt;
  const expires = item.expiresAt ?? promotionExpiresAt(paid, item.months);
  const category = resourceCatalog.find(entry => entry.id === item.category)?.label ?? item.category;
  return <>
    <dl className="tool-results prototype-receipt-box">
      <div className="tool-result"><dt>关联订单号</dt><dd>{item.orderNo}</dd></div>
      <div className="tool-result"><dt>收款方</dt><dd>Toolbox 资源导航平台</dd></div>
      <div className="tool-result"><dt>收据邮箱</dt><dd>{item.receiptEmail ?? "—"}</dd></div>
      <div className="tool-result"><dt>支付方式</dt><dd>{item.payMethod ?? "Dodo Payments"}</dd></div>
      <div className="tool-result"><dt>收款时间（UTC）</dt><dd><time dateTime={new Date(paid).toISOString()}>{utcTime(paid)}</time></dd></div>
      <div className="tool-result"><dt>推广站点</dt><dd>{item.name}</dd></div>
      <div className="tool-result"><dt>展位与周期</dt><dd>首页推广 · {item.months} 个月（{category}）</dd></div>
      <div className="tool-result"><dt>有效期（UTC）</dt><dd>{date.format(paid)} 至 {date.format(expires)}</dd></div>
      <div className="tool-result strong"><dt>实付金额</dt><dd>{paidAmount(item.totalCents)}</dd></div>
    </dl>
    <button className="prototype-button primary prototype-button--wide" type="button" onClick={() => window.print()}>打印收据</button>
  </>;
}
