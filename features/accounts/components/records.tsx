"use client";

import { useEffect, useState } from "react";
import { Receipt } from "./receipt";
import { SiteDetails, SiteFacts } from "./site-details";
import { PromotionPeriod } from "./promotion-period";
import { Modal } from "../../../components/ui/modal";
import { SearchBox } from "../../../components/ui/search-box";
import { WorkspaceTable, type TableColumn } from "../../../components/ui/workspace-table";
import type { ApplicationRecord, AuthUser } from "../../../src/shared/types";
import { api, post } from "../api";
import { paidAmount, statusLabel, utcTime } from "../order-format";
import { resourceCatalog } from "../../../data/resources";

type View = "applications" | "review" | "orders";
type Dialog = { kind: "review" | "checkout" | "receipt"; item: ApplicationRecord };

const appFilters = [
  ["all", "全部"], ["review", "待审核"], ["payment", "待付款"], ["live", "已上线"], ["rejected", "已驳回"], ["closed", "超时 / 下架"],
] as const;
const orderFilters = [
  ["paid", "已付款总额"], ["payment", "待付款总额"], ["all", "付费订单总数"], ["exceptions", "异常"], ["removed", "已结束"],
] as const;
const orderStatuses = [
  ["all", "全部状态"], ["paid", "已付款"], ["live", "已上线"], ["payment", "待付款"],
  ["review", "待审核"], ["exceptions", "异常"], ["removed", "已结束"],
] as const;
const categoryNames = new Map(resourceCatalog.map(entry => [entry.id, entry.label]));

function countdown(deadline: number, now: number) {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
}

function matches(item: ApplicationRecord, key: string) {
  if (key === "all") return true;
  if (key === "paid") return item.paidAt !== null;
  if (key === "exceptions") return item.status === "rejected" || item.status === "expired";
  if (key === "closed") return item.status === "expired" || item.status === "removed";
  return item.status === key;
}

export function Records({ records, view, user, initialNow, verifyId, initialView, devTools = false }: {
  records: ApplicationRecord[]; view: View; user: AuthUser; initialNow: number; verifyId?: string; initialView?: string; devTools?: boolean;
}) {
  const [data, setData] = useState(records);
  const [filter, setFilter] = useState(() => {
    const key = initialView === "other" ? "closed" : initialView;
    return view !== "orders" && appFilters.some(([value]) => value === key) ? key! : "all";
  });
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>();
  const [reviewNote, setReviewNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(initialNow);
  const [pending, setPending] = useState(false);
  const order = view === "orders";
  const adminOrder = order && user.role === "admin";
  const base = order ? data.filter(item => item.placement === "home") : data;
  const normalized = query.trim().toLowerCase();
  const visible = base.filter(item => matches(item, filter) &&
    `${item.orderNo} RCPT-${item.orderNo.replace(/^TB-/, "")} ${item.name} ${item.url} ${categoryNames.get(item.category) ?? ""}`
      .toLowerCase().includes(normalized));
  const filters = order ? orderFilters : appFilters;
  const searchLabel = order ? "搜索订单号或推广站点" : "搜索订单号、站点名称或域名";
  const update = (application: ApplicationRecord) =>
    setData(current => current.map(item => item.id === application.id ? application : item));

  useEffect(() => {
    if (!order || !data.some(item => item.status === "payment")) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [order, data]);

  useEffect(() => {
    if (!verifyId) return;
    post<{ application: ApplicationRecord }>(`/api/account/orders/${encodeURIComponent(verifyId)}/verify`, {})
      .then(({ application }) => { update(application); setNotice(application.paidAt ? "付款已确认。" : "付款状态待确认。"); })
      .catch(err => setError(String(err)))
      .finally(() => {
        const locationUrl = new URL(location.href);
        locationUrl.searchParams.delete("verify_order");
        history.replaceState(null, "", locationUrl);
      });
  }, [verifyId]);

  async function mutate(path: string, body?: unknown, removeId?: string) {
    if (pending) return;
    setPending(true); setError("");
    try {
      if (removeId) {
        await api(path, { method: "DELETE" });
        setData(current => current.filter(item => item.id !== removeId));
      } else {
        const result = await post<{ application?: ApplicationRecord; checkoutUrl?: string }>(path, body);
        if (result.checkoutUrl) { location.assign(result.checkoutUrl); return; }
        if (result.application) update(result.application);
      }
      setDialog(undefined);
      setNotice("操作已完成。");
    } catch (err) { setError(err instanceof Error ? err.message : "操作失败。"); }
    finally { setPending(false); }
  }

  function actionsFor(item: ApplicationRecord) {
    if (view === "review" && item.status === "review") {
      return <button className="prototype-button primary" type="button"
        onClick={() => { setError(""); setReviewNote(""); setDialog({ kind: "review", item }); }}>审核</button>;
    }
    if (view === "applications" && item.status === "rejected") {
      return <a className="prototype-button" href={`/advertise?application=${encodeURIComponent(item.id)}#apply`}>修改</a>;
    }
    if (view === "applications" && item.status === "review") {
      return <button className="prototype-button" type="button" onClick={() => {
        if (confirm("撤回这条待审核申请？")) void mutate(`/api/account/applications/${item.id}`, undefined, item.id);
      }}>撤回</button>;
    }
    if (order && item.paidAt !== null) {
      return <button className="prototype-button" type="button" onClick={() => setDialog({ kind: "receipt", item })}>收据</button>;
    }
    if (order && user.role === "user" && item.status === "payment") {
      return <>
        <button className="prototype-button primary" type="button" disabled={item.payBy !== null && item.payBy <= now}
          onClick={() => { setError(""); setDialog({ kind: "checkout", item }); }}>立即付款</button>
        {item.payBy && <small className="prototype-pay-timer">剩余 {countdown(item.payBy, now)}</small>}
      </>;
    }
    return "—";
  }

  const columns: TableColumn<ApplicationRecord>[] = [
    {
      header: "订单号",
      render: item => <button type="button" className="toolbox-copy-order" onClick={async () => {
        try { await navigator.clipboard.writeText(item.orderNo); setNotice("订单号已复制。"); }
        catch { setError("无法复制订单号。"); }
      }}>{item.orderNo}</button>,
    },
    { header: "站点名称", render: item => <SiteDetails site={item} /> },
  ];
  if (!order) columns.push(
    { header: "所属分类", render: item => categoryNames.get(item.category) ?? item.category },
    { header: "细分小组", render: item => item.group || "—" },
  );
  columns.push(
    { header: order ? "套餐" : "收录方式", render: item => item.placement === "home" ? "首页推广" : "免费收录" },
    { header: "推广周期", render: item => <PromotionPeriod record={item} now={now} /> },
  );
  if (order) columns.push(
    { header: "支付方式", render: item => item.payMethod ?? (item.status === "payment" ? "待支付" : "—") },
  );
  columns.push(
    { header: "金额", render: item => paidAmount(item.totalCents) },
    { header: "状态", render: item => <span className={`toolbox-status ${item.status}`}>{statusLabel[item.status]}</span> },
    { header: order ? "收款时间" : "提交时间", render: item => utcTime(order ? item.paidAt : item.createdAt) },
    { header: "操作", render: actionsFor },
  );

  return <>
    {view === "review" && devTools && <div className="prototype-actions"><button type="button" className="prototype-button" onClick={async () => {
      if (!confirm("载入本地示例数据？")) return;
      try { await post("/api/admin/dev/seed", {}); location.reload(); }
      catch (err) { setError(String(err)); }
    }}>重置示例数据</button></div>}
    <div className={order ? "prototype-kpi-grid prototype-kpi-grid--orders" : "prototype-status-grid toolbox-status-grid"}>
      {filters.map(([key, label]) => {
        const subset = base.filter(item => matches(item, key));
        const metric = order && (key === "paid" || key === "payment") ? paidAmount(subset.reduce((sum, item) => sum + item.totalCents, 0)) : subset.length;
        const title = adminOrder && key === "paid" ? "已实收总额" : adminOrder && key === "payment" ? "待收款总额" : label;
        const detail = order ? {
          paid: `来自 ${subset.length} 笔已付款订单`, payment: `${subset.length} 笔待支付订单`,
          all: "含待审核与进行中订单", exceptions: "付款超时或已驳回", removed: "已下架的推广订单",
        } : undefined;
        return <button key={key} type="button" data-card-filter className={`prototype-panel prototype-kpi${filter === key ? " is-accent" : ""}`}
          aria-pressed={filter === key} onClick={() => setFilter(key)}><span className="prototype-kpi-label">{title}</span><strong className="prototype-kpi-value">{metric}</strong>
          {detail && key in detail && <span className="prototype-kpi-sub">{detail[key as keyof typeof detail]}</span>}</button>;
      })}
    </div>
    <div className="prototype-filter-bar toolbox-workspace-search">
      <SearchBox value={query} onChange={setQuery} label={searchLabel} placeholder={searchLabel} />
      {adminOrder && <select className="prototype-button" aria-label="按订单状态筛选" value={filter}
        onChange={event => setFilter(event.currentTarget.value)}>
        {orderStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {!dialog && error && <p role="alert">{error}</p>}
    <section className="prototype-panel">
      <div className="prototype-panel-heading">
        <h2>{order ? "交易流水明细" : "申请明细"}（{visible.length} {order ? "笔" : "条"}）</h2>
        <span>{order ? "点击订单号可直接复制 · 收款时间" : "提交时间"}以 UTC 显示</span>
      </div>
      <WorkspaceTable rows={visible} columns={columns} rowKey={item => item.id}
        label="记录表格" emptyMessage="没有找到匹配的记录。" />
    </section>
    {dialog && <Modal printable={dialog.kind === "receipt"} onClose={() => { setDialog(undefined); setError(""); }} label={dialog.kind === "review" ? "审核申请" : dialog.kind === "checkout" ? "立即付款" : "电子收据"}>
        <div className="prototype-panel-heading">
          <h2>{dialog.kind === "review" ? "审核申请" : dialog.kind === "checkout" ? "立即付款" : "电子收据"}</h2>
          <button className="prototype-button" type="button" aria-label="关闭" onClick={() => { setDialog(undefined); setError(""); }}>×</button>
        </div>
        {dialog.kind !== "review" && <p><strong>{dialog.item.name}</strong> · {dialog.item.orderNo}</p>}
        {dialog.kind === "receipt" ? <Receipt item={dialog.item} /> : <form onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          if (dialog.kind === "review") {
            const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
            void mutate(`/api/admin/applications/${dialog.item.id}/review`, { decision: submitter?.value || "approve", note: form.get("note") });
          } else {
            void mutate(`/api/account/orders/${dialog.item.id}/checkout`, { receiptEmail: form.get("receiptEmail") });
          }
        }}>
          {dialog.kind === "review" ? <>
            <SiteFacts site={dialog.item} linkUrl />
            <label className="prototype-field">审核意见<textarea name="note" maxLength={200} value={reviewNote} onChange={event => setReviewNote(event.currentTarget.value)} placeholder="通过可不填，驳回时请填写原因" /></label>
            <div className="prototype-actions">{["描述过简", "无法访问", "分类不符"].map(reason => <button type="button" key={reason} className="prototype-button" onClick={() => setReviewNote(reason)}>{reason}</button>)}</div>
            <div className="prototype-actions">
              <button className="prototype-button danger" type="submit" name="decision" value="reject" disabled={pending}>驳回申请</button>
              <button className="prototype-button primary" type="submit" name="decision" value="approve" disabled={pending}>通过审核</button>
            </div>
          </> : <>
            <p>{paidAmount(dialog.item.totalCents)} · {dialog.item.months} 个月</p>
            <label className="prototype-field">收据邮箱<input type="email" name="receiptEmail" required defaultValue={dialog.item.receiptEmail ?? user.receiptEmail ?? ""} /></label>
            <button className="prototype-button primary" type="submit" disabled={pending}>确认付款</button>
          </>}
        </form>}
        {error && <p role="alert">{error}</p>}
    </Modal>}
  </>;
}
