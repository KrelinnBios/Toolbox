"use client";

import { useState } from "react";
import { Modal } from "../../../components/ui/modal";
import { resourceCatalog } from "../../../data/resources";
import { isValidHttpUrl, type ApplicationRecord } from "../../../src/shared/types";
import { paidAmount, utcTime } from "../order-format";

type Details = Pick<ApplicationRecord, "name" | "url" | "desc" | "category" | "group"> &
  Partial<Pick<ApplicationRecord, "placement" | "createdAt" | "orderNo" | "months" | "totalCents" | "note">>;

export function SiteFacts({ site, linkUrl = false }: { site: Details; linkUrl?: boolean }) {
  const href = isValidHttpUrl(site.url)?.href;
  const category = resourceCatalog.find(entry => entry.id === site.category)?.label ?? site.category;
  const placement = site.placement === "home" ? "首页推广" : site.placement === "free" ? "免费收录" : "内置精选";
  return <section className="prototype-site-details">
    <div className="prototype-panel-heading"><h3>{site.name}</h3>
      <span className={`prototype-source-tag is-${site.placement ?? "builtin"}`}>{placement}</span></div>
    <dl>
      <div className="prototype-site-details-wide"><dt>网站网址</dt><dd>
        {href && linkUrl ? <a href={href} target="_blank" rel="noopener noreferrer">{site.url}</a> : site.url}
      </dd></div>
      <div className="prototype-site-details-wide"><dt>网站简介</dt><dd>{site.desc}</dd></div>
      <div><dt>所属分类</dt><dd>{category}</dd></div>
      <div><dt>细分小组</dt><dd>{site.group || "未选择"}</dd></div>
      {site.createdAt !== undefined && <div><dt>提交时间（UTC）</dt><dd>{utcTime(site.createdAt)}</dd></div>}
      {site.orderNo && <div><dt>订单号</dt><dd>{site.orderNo}</dd></div>}
      {site.placement === "home" && site.months && site.totalCents !== undefined &&
        <div><dt>推广周期与金额</dt><dd>{site.months} 个月 · {paidAmount(site.totalCents)}</dd></div>}
      {site.note && <div className="prototype-site-details-wide"><dt>审核意见</dt><dd>{site.note}</dd></div>}
    </dl>
  </section>;
}

export function SiteDetails({ site }: { site: Details }) {
  const [open, setOpen] = useState(false);
  const href = isValidHttpUrl(site.url)?.href;
  return <>
    <button className="prototype-record-url" type="button" onClick={() => setOpen(true)}>{site.name}</button>
    {open && <Modal label="站点信息" onClose={() => setOpen(false)}>
      <div className="prototype-panel-heading"><h2>站点信息</h2>
        <button className="prototype-button" type="button" aria-label="关闭" onClick={() => setOpen(false)}>×</button></div>
      <SiteFacts site={site} />
      {href && <a className="prototype-button primary prototype-button--wide" href={href} target="_blank" rel="noopener noreferrer">访问站点</a>}
    </Modal>}
  </>;
}
