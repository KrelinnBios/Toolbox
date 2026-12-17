"use client";

import { WorkspaceSelect } from "../../../components/ui/workspace-select";

import { useState } from "react";
import { MS_PER_DAY, TREND_RANGES, type AnalyticsPayload, type ApplicationRecord, type TrendRangeDays } from "../../../src/shared/types";
import { WorkspaceTable, type TableColumn } from "../../../components/ui/workspace-table";
import { api } from "../../accounts/api";
import { paidAmount, statusLabel } from "../../accounts/order-format";
import { SiteDetails } from "../../accounts/components/site-details";
import { resourceCatalog } from "../../../data/resources";

const number = new Intl.NumberFormat("zh-CN");

export function Traffic({ initial, admin, initialNow }: { initial: AnalyticsPayload; admin: boolean; initialNow: number }) {
  const [data, setData] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revenueDays, setRevenueDays] = useState<TrendRangeDays>(7);
  const summary = data.summary;
  const approved = data.applications.filter(item => item.status === "live" || item.status === "removed")
    .sort((a, b) => b.metrics.clicks - a.metrics.clicks);
  const revenueStart = initialNow - initialNow % MS_PER_DAY - (revenueDays - 1) * MS_PER_DAY;
  const paidInRange = admin ? approved.filter(item => item.placement === "home" && item.paidAt !== null &&
    item.paidAt >= revenueStart && item.paidAt <= initialNow) : [];
  const ctr = summary.totalViews ? (summary.totalClicks / summary.totalViews * 100).toFixed(2) : "0.00";
  const kpis = admin ? [
    ["已实收总收入", paidAmount(summary.totalRevenueCents), `来自 ${number.format(summary.homePaidCount)} 笔已生效推广`],
    ["待付款应收", paidAmount(summary.pendingRevenueCents), `${number.format(summary.pendingCount)} 笔待确认订单`],
    ["已通过站点总曝光", number.format(summary.totalViews), `覆盖 ${number.format(summary.approvedCount)} 个已通过站点`],
    ["总点击 / 平均点击率", number.format(summary.totalClicks), `平均 CTR ${ctr}%`],
  ] : [
    ["已通过站点", number.format(summary.approvedCount), `${number.format(summary.liveCount)} 个正在展示`],
    ["累计曝光量", number.format(summary.totalViews), "在首页及分类页曝光"],
    ["累计点击量", number.format(summary.totalClicks), "访问点击您的站点"],
    ["平均点击率", `${ctr}%`, "点击量 / 曝光量"],
  ];
  const max = Math.max(1, ...data.trend.map(point => point.value));
  const width = 600;
  const chart = data.trend.map((point, index) => ({
    ...point, x: 32 + index * (width - 64) / Math.max(1, data.trend.length - 1), y: 142 - point.value / max * 110,
  }));
  async function setDays(days: TrendRangeDays) {
    setPending(true); setError("");
    try { setData(await api<AnalyticsPayload>(`${admin ? "/api/admin/overview" : "/api/account/traffic"}?days=${days}`)); }
    catch (err) { setError(err instanceof Error ? err.message : "无法载入流量统计。"); }
    finally { setPending(false); }
  }

  const columns: TableColumn<ApplicationRecord>[] = [];
  if (admin) columns.push({
    header: "订单号",
    render: item => <button className="prototype-order-code" type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(item.orderNo); setNotice("订单号已复制。"); }
      catch { setNotice("无法复制订单号。"); }
    }}><code>{item.orderNo}</code></button>,
  });
  columns.push(
    { header: "站点名称", render: item => <SiteDetails site={item} /> },
    { header: "分类", render: item => resourceCatalog.find(category => category.id === item.category)?.label ?? item.category },
    { header: "细分小组", render: item => item.group || "—" },
    { header: "展示方式", render: item => item.placement === "home" ? "首页推广" : "免费收录" },
    { header: "状态", className: "is-status",
      render: item => <span className="prototype-status" data-status={item.status}>{statusLabel[item.status]}</span> },
  );
  if (admin) columns.push({
    header: "贡献收入", className: "is-num",
    render: item => item.totalCents > 0 ? paidAmount(item.totalCents) : "免费",
  });
  columns.push(
    { header: "曝光量", className: "is-num", render: item => number.format(item.metrics.views) },
    { header: "点击量", className: "is-num", render: item => number.format(item.metrics.clicks) },
    { header: "点击率", className: "is-num",
      render: ({ metrics }) => metrics.views ? `${(metrics.clicks / metrics.views * 100).toFixed(2)}%` : "0.00%" },
  );
  if (!admin) columns.push({
    header: "点击占比", className: "is-num",
    render: ({ metrics }) => `${summary.totalClicks ? Math.round(metrics.clicks / summary.totalClicks * 100) : 0}%`,
  });

  const cards = <div className={admin ? "prototype-kpi-grid" : "prototype-kpi-grid--2x2"}>
      {kpis.map(([label, value, detail], index) => <section key={label} className={`prototype-panel prototype-kpi${index === 0 ? " is-accent" : ""}`}>
        <span className="prototype-kpi-label">{label}</span><strong className="prototype-kpi-value">{value}</strong>
        <span className="prototype-kpi-sub">{detail}</span>
      </section>)}
    </div>;
  const trend = <section className="prototype-panel prototype-trend-card">
        <div className="prototype-panel-heading">
          <h2>近 {data.days} 日点击趋势</h2>
          <WorkspaceSelect label="时间范围" value={String(data.days)} disabled={pending}
            options={TREND_RANGES.map(day => ({ value: String(day), label: `${day} 天` }))}
            onChange={value => void setDays(Number(value) as TrendRangeDays)} />
        </div>
        <p>合计 {number.format(data.trendTotal)} 次</p>
        <svg className="toolbox-trend" viewBox={`0 0 ${width} 175`} role="img" aria-label={`近 ${data.days} 日点击趋势，共 ${data.trendTotal} 次`}>
          <path d={`M32 142H${width - 32}`} stroke="currentColor" />
          <polyline points={chart.map(point => `${point.x},${point.y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
          {chart.map((point, index) => <g key={index}>
            <circle cx={point.x} cy={point.y} r={chart.length > 30 ? 2 : 4} fill="#f6e749" stroke="currentColor"><title>{point.rangeLabel}，{point.value} 次</title></circle>
            {(chart.length <= 7 || index === 0 || index === chart.length - 1) && <text x={point.x} y="163" textAnchor="middle" fill="currentColor" fontSize="11">{point.label}</text>}
          </g>)}
        </svg>
        {error && <p role="alert">{error}</p>}
      </section>;
  return <div className="prototype-analytics-stack">
    {admin ? <>
      {cards}
      <div className="prototype-analytics-grid">
        <section className="prototype-panel prototype-revenue-card">
          <div className="prototype-panel-heading"><h2>首页推广收入</h2>
            <WorkspaceSelect label="收款时间范围" value={String(revenueDays)}
              options={TREND_RANGES.map(day => ({ value: String(day), label: `${day} 天` }))}
              onChange={value => setRevenueDays(Number(value) as TrendRangeDays)} />
          </div>
          <dl className="prototype-revenue-summary">
            <div className="prototype-revenue-row"><dt>已收款 <span>{number.format(paidInRange.length)} 笔</span></dt>
              <dd>{paidAmount(paidInRange.reduce((sum, item) => sum + item.totalCents, 0))}</dd></div>
            <div className="prototype-revenue-row"><dt>全部待付款 <span>{number.format(summary.pendingCount)} 笔</span></dt>
              <dd>{paidAmount(summary.pendingRevenueCents)}</dd></div>
          </dl>
        </section>
        {trend}
      </div>
    </> : <div className="prototype-traffic-top">{cards}{trend}</div>}
    {notice && <p role="status">{notice}</p>}
    <section className="prototype-panel">
      <div className="prototype-panel-heading"><h2 id="traffic-details">{admin ? "已通过站点流量与收入明细" : "已通过站点流量明细"}</h2>
        <span className="prototype-meta">按点击量排序 · 首页点击实时入库</span></div>
      <WorkspaceTable rows={approved} columns={columns} rowKey={item => item.id}
        labelledBy="traffic-details" className={`prototype-table--compact ${admin ? "prototype-table--metrics" : "prototype-table--traffic"}`}
        emptyMessage="暂无已通过的站点。" />
    </section>
  </div>;
}
