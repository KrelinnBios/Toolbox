"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { publicCopy } from "../../i18n/public";

export type DirectoryEntry = { id: string; label: string; count: number };

export function CategoryDirectory({ entries, hrefPrefix = "", beforeNavigate, inline = false }: {
  entries: DirectoryEntry[];
  hrefPrefix?: string;
  beforeNavigate?: () => void;
  inline?: boolean;
}) {
  const [active, setActive] = useState<string | undefined>(entries[0]?.id);
  const navigation = useRef<HTMLElement>(null);
  const jump = useRef<{ frame: number; quiet: number } | null>(null);

  const finishJump = useCallback(() => {
    if (!jump.current) return;
    cancelAnimationFrame(jump.current.frame);
    window.clearTimeout(jump.current.quiet);
    jump.current = null;
  }, []);

  // Keep the clicked category selected until native scrolling settles.
  const waitForScrollToSettle = useCallback(() => {
    if (!jump.current) return;
    window.clearTimeout(jump.current.quiet);
    jump.current.quiet = window.setTimeout(finishJump, 160);
  }, [finishJump]);

  useEffect(() => finishJump, [finishJump]);

  useEffect(() => {
    if (hrefPrefix) return;
    let frame = 0;
    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bar = navigation.current;
        if (!bar?.getClientRects().length) return;
        if (inline) bar.toggleAttribute("data-stuck", Math.abs(bar.getBoundingClientRect().top) < 1);
        if (jump.current) return;
        const visible = entries.map(entry => document.getElementById(entry.id))
          .filter((node): node is HTMLElement => !!node && !node.hidden);
        const line = innerHeight * .4;
        const bottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
        const id = (bottom ? visible.at(-1) : visible.findLast(node => node.getBoundingClientRect().top <= line) ?? visible[0])?.id;
        setActive(id);
      });
    }
    function onScroll() {
      if (jump.current) waitForScrollToSettle();
      update();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) finishJump();
    }
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) finishJump();
    }
    function onTouchMove(event: TouchEvent) {
      if (event.target instanceof Node && !navigation.current?.contains(event.target)) finishJump();
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", update);
    };
  }, [entries, finishJump, hrefPrefix, inline, waitForScrollToSettle]);

  useLayoutEffect(() => {
    if (!active || !matchMedia("(max-width: 800px)").matches) return;
    const list = navigation.current;
    const current = list?.querySelector('[aria-current="location"]');
    if (!list || !current) return;
    const item = current.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    list.scrollBy({ left: item.left + item.width / 2 - bounds.left - bounds.width / 2 });
  }, [active]);

  return (
    <nav ref={navigation} className={`tools-tabs${inline ? " tools-tabs--inline" : ""}`} aria-label={publicCopy.directory}>
      {entries.map(({ id, label, count }) => (
        <a key={id} href={`${hrefPrefix}#${id}`} className={`tools-tab category-${id}${!hrefPrefix && active === id ? " is-active" : ""}`}
          aria-current={!hrefPrefix && active === id ? "location" : undefined}
          onClick={hrefPrefix ? undefined : event => {
            event.preventDefault();
            finishJump();
            const pending = { frame: 0, quiet: 0 };
            jump.current = pending;
            beforeNavigate?.();
            setActive(id);
            history.replaceState(null, "", `#${id}`);
            pending.frame = requestAnimationFrame(() => {
              document.getElementById(id)?.scrollIntoView({
                block: "start",
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              });
              waitForScrollToSettle();
            });
          }}>
          <span>{label}</span><span className="tools-tab-count">{count}</span>
        </a>
      ))}
    </nav>
  );
}
