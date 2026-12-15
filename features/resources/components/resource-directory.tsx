"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PublicLayout } from "../../../components/layout/public-layout";
import { CategoryDirectory, type DirectoryEntry } from "../../../components/navigation/category-directory";
import { CatalogHeading, CatalogSection } from "../../../components/navigation/catalog-section";
import { SearchBox } from "../../../components/ui/search-box";
import { CardText } from "../../../components/ui/card-text";
import { publicCopy } from "../../../i18n/public";
import type { Resource, ResourceCategory } from "../types";
import { Promotions } from "./promotions";

const copy = publicCopy.resources;

function resourceHost(url: string) {
  return new URL(url).hostname;
}

function track(id: string, kind: "view" | "click") {
  const body = JSON.stringify({ id, kind });
  void fetch("/api/public/track", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
}

function ResourceCard({ item, sponsored = false }: { item: Resource; sponsored?: boolean }) {
  const host = resourceHost(item.url);
  return (
    <a className={`tools-card${sponsored ? " tools-card--promo" : ""}`} href={item.url}
      target="_blank" rel={sponsored ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}
      onClick={item.applicationId ? () => track(item.applicationId!, "click") : undefined}>
      <span className="tools-card-icon" aria-hidden="true">
        <span>{Array.from(item.name)[0]?.toUpperCase()}</span>
        {/* Preserve the existing site icon service and referrer policy. */}
        <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`}
          width={20} height={20} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
          onError={event => { event.currentTarget.hidden = true; }} />
      </span>
      <CardText name={item.name} description={item.desc} host={host.replace(/^www\./, "")} />
      {sponsored && <span className="tools-card-badge">{copy.sponsored}</span>}
    </a>
  );
}

export function ResourceDirectory({ catalog, promotions, homeSlots, categorySlots, initialNow, actions, loginFallback }: {
  catalog: ResourceCategory[];
  promotions: Resource[];
  homeSlots: number;
  categorySlots: number;
  initialNow: number;
  actions: ReactNode;
  loginFallback?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [now, setNow] = useState(initialNow);
  const active = (item: Resource) => !item.expiresAt || item.expiresAt > now;
  const livePromotions = promotions.filter(active);
  const seen = useRef(new Set<string>());
  const onView = useCallback((items: Resource[]) => {
    for (const { applicationId } of items) if (applicationId && !seen.current.has(applicationId)) {
      seen.current.add(applicationId); track(applicationId, "view");
    }
  }, []);
  useEffect(() => {
    const expiry = promotions.reduce((next, item) => item.expiresAt && item.expiresAt > now ? Math.min(next, item.expiresAt) : next, Infinity);
    if (!Number.isFinite(expiry)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, Math.min(2_147_483_647, expiry - Date.now())));
    return () => clearTimeout(timer);
  }, [promotions, now]);
  const itemMatches = (item: Resource, label: string) => (resourceHost(item.url) + " " + item.name + " " + item.desc + " " + label).toLowerCase().includes(query);
  const homeVisible = livePromotions.filter(item => itemMatches(item, catalog.find(category => category.promotions?.some(site => site.applicationId === item.applicationId))?.label ?? ""));
  const promotedCard = (item: Resource) => <ResourceCard key={item.applicationId ?? item.url} item={item} sponsored />;
  const entries = useMemo<DirectoryEntry[]>(() => [
    ...(homeVisible.length ? [{ id: "home-promotion", label: copy.promotion, count: livePromotions.length }] : []),
    ...catalog.map(category => ({ id: category.id, label: category.label, count: category.items.length })),
  ], [catalog, livePromotions.length, homeVisible.length]);
  const filtered = catalog.map(category => ({
    ...category,
    items: category.items.filter(item => itemMatches(item, category.label)),
    promotions: category.promotions?.filter(item => active(item) && itemMatches(item, category.label)) ?? [],
  }));
  const total = filtered.reduce((sum, category) => sum + category.items.length, 0);
  return (
    <PublicLayout selected="resources" mobileDirectory actions={actions}
      directory={<CategoryDirectory entries={entries} beforeNavigate={() => setSearch("")} />}>
      {loginFallback}
      <CatalogHeading title={copy.title} count={copy.count(total)} />
      <p className="tools-disclaimer"><strong>{copy.disclaimerLabel}</strong> {copy.disclaimer}</p>
      <SearchBox value={search} onChange={setSearch} label={copy.searchLabel} placeholder={copy.placeholder} />
      <CategoryDirectory entries={entries} beforeNavigate={() => setSearch("")} inline />
      <p className="tools-empty" hidden={total > 0 || homeVisible.length > 0}>{copy.empty}</p>
      <div className="tools-sections">
        {homeVisible.length > 0 && (
          <section id="home-promotion" className="tools-section prototype-home-promotion" aria-labelledby="home-promotion-title">
            <div className="tools-section-head"><h2 id="home-promotion-title" className="tools-section-title">{copy.promotion}</h2></div>
            <Promotions items={homeVisible} slots={homeSlots} query={query} onView={onView} renderCard={promotedCard} />
          </section>
        )}
        {filtered.map(category => {
          const showPromotions = category.promotions.length > 0;
          return (
            <CatalogSection key={category.id} id={category.id} label={category.label}
              count={copy.count(category.items.length)} hidden={!category.items.length && !showPromotions}>
              {showPromotions && <Promotions items={category.promotions} slots={categorySlots} query={query} onView={onView} renderCard={promotedCard} />}
              {category.items.map(item => <ResourceCard key={item.applicationId ?? item.url} item={item} />)}
            </CatalogSection>
          );
        })}
      </div>
    </PublicLayout>
  );
}
