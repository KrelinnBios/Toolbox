"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Resource } from "../types";

export const promotionRotationSeconds = 6;

export function Promotions({ items, slots, query, onView, renderCard }: {
  items: Resource[]; slots: number; query: string; onView: (items: Resource[]) => void; renderCard: (item: Resource) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const paused = useRef(false);
  const pageCount = Math.ceil(items.length / slots);
  const current = Math.min(page, Math.max(0, pageCount - 1));
  const shown = useMemo(() => query ? items : items.slice(current * slots, (current + 1) * slots), [items, query, current, slots]);
  useEffect(() => {
    if (pageCount < 2 || query || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      if (paused.current || document.hidden) return;
      setPage(currentPage => (currentPage + 1) % pageCount);
    }, promotionRotationSeconds * 1000);
    return () => clearInterval(interval);
  }, [pageCount, query]);
  useEffect(() => onView(shown), [shown, onView]);
  return <div className="prototype-category-promos" onMouseEnter={() => { paused.current = true; }}
    onMouseLeave={() => { paused.current = false; }} onFocus={() => { paused.current = true; }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) paused.current = false; }}>
    {pageCount > 1 && !query && <div className="prototype-carousel-dots" role="group" aria-label="推广轮播分页">
      {Array.from({ length: pageCount }, (_, index) => <button key={index} type="button" className="prototype-carousel-dot"
        aria-label={`第 ${index + 1} 组推广`} aria-pressed={index === current} onClick={() => setPage(index)} />)}
    </div>}
    <div className="tools-grid">{shown.map(renderCard)}</div>
  </div>;
}
