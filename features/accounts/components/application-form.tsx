"use client";

import { useState } from "react";
import { CardText } from "../../../components/ui/card-text";
import type { ResourceCategory } from "../../resources/types";
import { DAYS_PER_PROMOTION_MONTH, PROMOTION_MONTH_OPTIONS, type ApplicationRecord, type PlacementType, type SiteSettings } from "../../../src/shared/types";
import { post } from "../api";
import { paidAmount } from "../order-format";

type Categories = Pick<ResourceCategory, "id" | "label"> & { groups: string[] };

export function ApplicationForm({ categories, settings, initial, initialPlacement }: {
  categories: Categories[]; settings: SiteSettings; initial?: ApplicationRecord; initialPlacement: PlacementType;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [desc, setDesc] = useState(initial?.desc ?? "");
  const [categoryId, setCategoryId] = useState(initial?.category ?? categories[0].id);
  const [group, setGroup] = useState(initial?.group ?? "");
  const [placement, setPlacement] = useState<PlacementType>(initial?.placement ?? initialPlacement);
  const [months, setMonths] = useState(initial?.months ?? 1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const category = categories.find(entry => entry.id === categoryId) ?? categories[0];
  let domain = "example.com";
  try { if (url) domain = new URL(url).hostname; } catch {}

  return <div className="prototype-columns prototype-application-grid" id="apply">
    <section className="prototype-panel">
      <div className="prototype-panel-heading">
        <h2>网站资料</h2>
        <div className="prototype-actions">
          <button type="button" className="prototype-button" onClick={() => {
            setName("Example Studio");
            setUrl("https://example.com/");
            setDesc("在线设计工具，支持制作海报和社交媒体图片。");
            setPlacement("home"); setMonths(1);
            const example = categories.find(item => item.id === "image-editing");
            if (example) { setCategoryId(example.id); setGroup(example.groups[0] ?? ""); }
          }}>填入示例</button>
          <button type="button" className="prototype-button" onClick={() => {
            setName(""); setUrl(""); setDesc(""); setCategoryId(categories[0].id); setGroup(""); setError("");
            setPlacement(initial?.placement ?? initialPlacement); setMonths(initial?.months ?? 1);
          }}>清空</button>
        </div>
      </div>
      {initial?.note && <p className="prototype-note">审核意见　{initial.note}</p>}
      <form className="prototype-form" method="post" onSubmit={async event => {
        event.preventDefault();
        if (saving) return;
        setSaving(true); setError("");
        try {
          await post("/api/account/applications", { id: initial?.id, name, url, desc, category: category.id, group: group || null, placement, months });
          location.assign("/account/applications");
        } catch (err) {
          setError(err instanceof Error ? err.message : "提交失败。");
          setSaving(false);
        }
      }}>
        <label className="prototype-field">网站名称 <small>{name.length} / {settings.nameMaxLen}</small>
          <input name="name" required value={name} maxLength={settings.nameMaxLen} placeholder="例如：Photopea 在线修图"
            onChange={event => setName(event.currentTarget.value)} />
        </label>
        <label className="prototype-field">网站网址
          <input name="url" required type="url" value={url} placeholder="https://example.com/"
            onChange={event => setUrl(event.currentTarget.value)} />
        </label>
        <label className="prototype-field">网站描述 <small>{desc.length} / {settings.descMaxLen}</small>
          <textarea name="desc" required value={desc} maxLength={settings.descMaxLen}
            placeholder="用一句话说清网站核心功能" onChange={event => setDesc(event.currentTarget.value)} />
        </label>
        <div className="prototype-apply-category">
          <label className="prototype-field">所属分类
            <select name="category" value={category.id} onChange={event => { setCategoryId(event.currentTarget.value); setGroup(""); }}>
              {categories.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="prototype-field">细分小组
            <select name="group" value={group} disabled={!category.groups.length}
              onChange={event => setGroup(event.currentTarget.value)}>
              <option value="">请选择用途小组</option>
              {category.groups.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="toolbox-choice"><legend>申请类型</legend>
          {(["home", "free"] as const).map(value => <button key={value} type="button"
            aria-pressed={placement === value} className={`prototype-button${placement === value ? " primary" : ""}`}
            onClick={() => setPlacement(value)}>{value === "home" ? "首页推广" : "免费收录"}</button>)}
        </fieldset>
        {placement === "home" && <fieldset className="toolbox-choice"><legend>推广周期</legend>
          {PROMOTION_MONTH_OPTIONS.map(value => <button key={value} type="button"
            aria-pressed={months === value} className={`prototype-button${months === value ? " primary" : ""}`}
            onClick={() => setMonths(value)}>{value} 个月</button>)}
        </fieldset>}
        <button type="submit" className="prototype-button primary prototype-button--wide" disabled={saving}>提交审核</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
    <section className="prototype-panel" aria-labelledby="preview-title">
      <h2 id="preview-title">卡片实时预览</h2>
      <div className={`tools-card${placement === "home" ? " tools-card--promo" : ""}`}>
        <span className="tools-card-icon" aria-hidden="true">{Array.from(name || "Example Studio")[0]}</span>
        <CardText name={name || "Example Studio"} description={desc || "在线设计工具，支持制作海报和社交媒体图片。"}
          host={domain} emphasizeName />
      </div>
      <p>展示位置　{placement === "home" ? `资源导航首页 · ${category.label} 分类顶部` : [category.label, group].filter(Boolean).join(" · ")}</p>
      {placement === "home" ? <>
        <p><strong>{paidAmount(Math.round(settings.homeMonthly * 100) * months)}</strong>（每月 {paidAmount(Math.round(settings.homeMonthly * 100))} × {months} 个月）</p>
        <p>付款上线后展示 {months * DAYS_PER_PROMOTION_MONTH} 天，到期自动下架。审核通过后保留 {settings.paymentHours} 小时付款窗口。</p>
      </> : <p>免费收录无需费用，审核通过后进入所属分类的普通资源列表。</p>}
    </section>
  </div>;
}
