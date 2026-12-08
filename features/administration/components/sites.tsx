"use client";

import { useState } from "react";
import { Modal } from "../../../components/ui/modal";
import { SearchBox } from "../../../components/ui/search-box";
import { WorkspaceTable, type TableColumn } from "../../../components/ui/workspace-table";
import { SiteDetails } from "../../accounts/components/site-details";
import { MS_PER_DAY, type ApplicationRecord } from "../../../src/shared/types";
import { resourceCatalog } from "../../../data/resources";
import { post } from "../../accounts/api";
import { PromotionPeriod } from "../../accounts/components/promotion-period";

const types = [["all", "总站点数"], ["builtin", "内置精选"], ["free", "免费收录"], ["home", "首页推广"]] as const;
type SiteType = typeof types[number][0];
const builtIn = resourceCatalog.flatMap(category => category.items.map(site => ({
  ...site, category: category.id, type: "builtin" as const, application: undefined,
})));
type SiteRow = typeof builtIn[number] | (ApplicationRecord & { application: ApplicationRecord; type: ApplicationRecord["placement"] });
const names = new Map(resourceCatalog.map(category => [category.id, category.label]));
const PAGE_SIZE = 50;
const date = new Intl.DateTimeFormat("zh-CN", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" });
const integer = new Intl.NumberFormat("zh-CN");

export function AdminSites({ initial, onlyPromotions, initialNow }: {
  initial: ApplicationRecord[]; onlyPromotions: boolean; initialNow: number;
}) {
  const [records, setRecords] = useState(initial);
  const [type, setType] = useState<SiteType>(onlyPromotions ? "home" : "all");
  const [status, setStatus] = useState("live");
  const [category, setCategory] = useState("");
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [extend, setExtend] = useState<ApplicationRecord>();
  const [extendDays, setExtendDays] = useState("30");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active: SiteRow[] = [...records.filter(item => item.status === "live" || item.status === "removed")
    .map(item => ({ ...item, application: item, type: item.placement })), ...builtIn];
  const inScope = active.filter(site => (!site.application ? status !== "removed" : status === "all" || site.application.status === status)
    && (type === "all" || site.type === type));
  const categories = resourceCatalog.filter(item => inScope.some(site => site.category === item.id));
  const effectiveCategory = categories.some(item => item.id === category) ? category : "";
  const groups = [...new Set(inScope.filter(site => !effectiveCategory || site.category === effectiveCategory).flatMap(site => site.group ? [site.group] : []))];
  const effectiveGroup = groups.includes(group) ? group : "";
  const normalized = query.trim().toLowerCase();
  const results = inScope.filter(site => (!effectiveCategory || site.category === effectiveCategory) && (!effectiveGroup || site.group === effectiveGroup)
    && `${site.name} ${site.desc} ${site.url} ${site.application?.orderNo ?? ""}`.toLowerCase().includes(normalized));
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const days = Number(extendDays);
  const validDays = Number.isInteger(days) && days >= 1 && days <= 365;

  async function mutate(item: ApplicationRecord, action: "extend" | "remove", body: unknown) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { application } = await post<{ application: ApplicationRecord }>(`/api/admin/applications/${item.id}/${action}`, body);
      setRecords(current => current.map(entry => entry.id === item.id ? application : entry));
      setExtend(undefined);
    } catch (err) { setError(err instanceof Error ? err.message : "操作失败。"); }
    finally { setBusy(false); }
  }

  const columns: TableColumn<SiteRow>[] = [
    { header: "站点名称", render: site => <SiteDetails site={site.application ?? site} /> },
    { header: "所属分类", render: site => names.get(site.category) ?? site.category },
    { header: "细分小组", render: site => site.group || "—" },
    { header: "展示类型", render: site => types.find(([key]) => key === site.type)?.[1] },
    { header: "推广周期", render: site => <PromotionPeriod record={site.application} now={initialNow} /> },
    {
      header: "推广表现",
      render: ({ application }) => {
        if (application?.placement !== "home") return "—";
        const { views, clicks } = application.metrics;
        const ctr = views ? (clicks / views * 100).toFixed(2) : "0.00";
        return `曝光 ${integer.format(views)} · 点击 ${integer.format(clicks)} · 点击率 ${ctr}%`;
      },
    },
    {
      header: "操作",
      render: ({ application }) => {
        if (!application) return "静态库内置";
        if (application.status !== "live") return "已下架";
        return <div className="prototype-actions">
          {application.placement === "home" && <button className="prototype-button" type="button"
            onClick={() => { setExtendDays("30"); setError(""); setExtend(application); }}>延期</button>}
          <button className="prototype-button danger" type="button" disabled={busy} onClick={() => {
            if (confirm(`下架「${application.name}」？`)) void mutate(application, "remove", {});
          }}>下架</button>
        </div>;
      },
    },
  ];

  return <div className="prototype-analytics-stack">
    <div className="prototype-kpi-grid">
      {types.map(([key, label]) => <button key={key} type="button" aria-pressed={key === type}
        data-card-filter className={`prototype-panel prototype-kpi${key === type ? " is-accent" : ""}`}
        onClick={() => { setType(key); setCategory(""); setGroup(""); setPage(0); }}><span className="prototype-kpi-label">{label}</span>
        <strong className="prototype-kpi-value">{active.filter(site => site.application?.status !== "removed" && (key === "all" || key === site.type)).length}</strong></button>)}
    </div>
    <div className="prototype-filter-bar toolbox-site-filters toolbox-workspace-search">
      <SearchBox value={query} onChange={value => { setQuery(value); setPage(0); }} label="搜索站点"
        placeholder="搜索站点名称、描述、域名或订单号" />
      <label><span className="sr-only">分类</span><select value={effectiveCategory} onChange={event => {
        setCategory(event.currentTarget.value); setGroup(""); setPage(0);
      }}><option value="">全部分类</option>{categories.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label><span className="sr-only">细分小组</span><select value={effectiveGroup} disabled={!groups.length} onChange={event => {
        setGroup(event.currentTarget.value); setPage(0);
      }}><option value="">全部小组</option>{groups.map(item => <option key={item}>{item}</option>)}</select></label>
      <label><span className="sr-only">站点状态</span><select value={status} onChange={event => {
        setStatus(event.currentTarget.value); setPage(0);
      }}><option value="live">已上线</option><option value="removed">已下架</option><option value="all">全部状态</option></select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    <section className="prototype-panel">
      <div className="prototype-panel-heading"><h2>站点明细（共 {results.length} 个）</h2>
        {pageCount > 1 && <div className="prototype-actions">
          <button className="prototype-button" type="button" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>上一页</button>
          <span>第 {currentPage + 1} / {pageCount} 页</span>
          <button className="prototype-button" type="button" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>下一页</button>
        </div>}
      </div>
      <WorkspaceTable rows={results.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)}
        columns={columns} rowKey={site => site.application?.id ?? site.url}
        label="站点明细" emptyMessage="未找到匹配的站点。" />
    </section>
    {extend && <Modal onClose={() => setExtend(undefined)} label="推广延期">
        <h2>推广延期</h2><p>{extend.name}</p>
        <form className="prototype-extend-form" onSubmit={event => {
          event.preventDefault();
          if (validDays) void mutate(extend, "extend", { days });
        }}>
          <fieldset className="prototype-extend-options"><legend>快捷延期</legend>
            <div className="prototype-extend-presets">{[7, 15, 30, 90].map(day =>
              <button key={day} className="prototype-button sm" type="button" aria-pressed={days === day} onClick={() => setExtendDays(String(day))}>{day} 天</button>)}</div>
          </fieldset>
          <label className="prototype-field">自定义天数<input required type="number" min={1} max={365} value={extendDays}
            onChange={event => setExtendDays(event.currentTarget.value)} name="days" /></label>
          <dl className="prototype-extend-dates">
            <div><dt>当前到期（UTC）</dt><dd>{extend.expiresAt === null ? "未设置" : date.format(extend.expiresAt)}</dd></div>
            <div><dt>预计延期至（UTC）</dt><dd><output>{validDays ? date.format(Math.max(initialNow, extend.expiresAt ?? 0) + days * MS_PER_DAY) : "—"}</output></dd></div>
          </dl>
          {error && <p role="alert">{error}</p>}
          <div className="prototype-actions">
            <button className="prototype-button" type="button" onClick={() => setExtend(undefined)}>取消</button>
            <button className="prototype-button primary" type="submit" disabled={busy || !validDays}>确认延期</button>
          </div>
        </form>
    </Modal>}
  </div>;
}
