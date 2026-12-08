"use client";

import { useEffect, useRef } from "react";

export function ViewportScrollbar() {
  const handle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const thumb = handle.current;
    if (!thumb || matchMedia("(forced-colors: active)").matches) return;
    const root = document.documentElement;
    const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
    let dragOffset: number | undefined;
    let visibleUntil = 0;
    let frame = 0;
    let timer = 0;
    const signals = new AbortController();
    const options = { signal: signals.signal };
    const scrolling = () => document.scrollingElement ?? root;
    root.classList.add("toolbox-overlay-scrollbar");

    function update() {
      frame = 0;
      if (!thumb) return;
      const element = scrolling();
      const view = element.clientHeight;
      const size = element.scrollHeight;
      const max = Math.max(0, size - view);
      thumb.hidden = !max || (touch && dragOffset === undefined && Date.now() >= visibleUntil);
      if (!max) return;
      const height = Math.min(view, Math.max(24, Math.round(view * view / size)));
      const ratio = element.scrollTop / max;
      thumb.style.height = `${height}px`;
      thumb.style.transform = `translateY(${ratio * (view - height)}px)`;
      thumb.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    function show() {
      if (touch) {
        visibleUntil = Date.now() + 500;
        root.classList.add("is-scrolling");
        clearTimeout(timer);
        timer = window.setTimeout(() => { root.classList.remove("is-scrolling"); schedule(); }, 500);
      }
      schedule();
    }
    thumb.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      dragOffset = event.clientY - thumb.getBoundingClientRect().top;
      thumb.classList.add("is-dragging");
      thumb.setPointerCapture(event.pointerId);
      event.preventDefault();
    }, options);
    thumb.addEventListener("pointermove", event => {
      if (dragOffset === undefined) return;
      const element = scrolling();
      const travel = element.clientHeight - thumb.offsetHeight;
      if (travel <= 0) return;
      element.scrollTop = Math.max(0, Math.min(travel, event.clientY - dragOffset)) / travel
        * (element.scrollHeight - element.clientHeight);
    }, options);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      thumb.addEventListener(type, () => {
        dragOffset = undefined; thumb.classList.remove("is-dragging"); show();
      }, options);
    }
    thumb.addEventListener("keydown", event => {
      const element = scrolling();
      const destinations: Record<string, number> = {
        ArrowDown: element.scrollTop + 40, ArrowUp: element.scrollTop - 40,
        PageDown: element.scrollTop + element.clientHeight * .9, PageUp: element.scrollTop - element.clientHeight * .9,
        Home: 0, End: element.scrollHeight - element.clientHeight,
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      element.scrollTop = destinations[event.key]; event.preventDefault();
    }, options);
    window.addEventListener("scroll", show, { ...options, passive: true, capture: true });
    window.addEventListener("touchmove", show, { ...options, passive: true });
    window.addEventListener("resize", schedule, options);
    window.addEventListener("pageshow", schedule, options);
    window.visualViewport?.addEventListener("resize", schedule, options);
    const observer = new ResizeObserver(schedule);
    observer.observe(root); observer.observe(document.body);
    update();
    return () => {
      signals.abort(); observer.disconnect(); cancelAnimationFrame(frame); clearTimeout(timer);
      root.classList.remove("toolbox-overlay-scrollbar", "is-scrolling");
    };
  }, []);
  return <div ref={handle} className="toolbox-overlay-thumb" role="scrollbar" aria-orientation="vertical"
    aria-label="页面滚动条" aria-controls="main" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} hidden tabIndex={0} />;
}
