"use client";

import { useEffect, useRef, useState } from "react";
import { publicCopy } from "../../i18n/public";

export type DirectoryEntry = { id: string; label: string; count: number };

export function CategoryDirectory({ entries, hrefPrefix = "", beforeNavigate }: {
  entries: DirectoryEntry[];
  hrefPrefix?: string;
  beforeNavigate?: () => void;
}) {
  const [active, setActive] = useState<string | undefined>(entries[0]?.id);
  const navigation = useRef<HTMLElement>(null);

  useEffect(() => {
    if (hrefPrefix) return;
    let frame = 0;
    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const visible = entries.map(entry => document.getElementById(entry.id))
          .filter((node): node is HTMLElement => !!node && !node.hidden);
        const line = innerHeight * .4;
        const bottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
        const id = (bottom ? visible.at(-1) : visible.findLast(node => node.getBoundingClientRect().top <= line) ?? visible[0])?.id;
        setActive(id);
      });
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [entries, hrefPrefix]);

  useEffect(() => {
    if (!active || !matchMedia("(max-width: 800px)").matches) return;
    const list = navigation.current;
    const current = list?.querySelector('[aria-current="location"]');
    if (!list || !current) return;
    const item = current.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    list.scrollBy({ left: item.left + item.width / 2 - bounds.left - bounds.width / 2 });
  }, [active]);

  return (
    <nav ref={navigation} className="tools-tabs" aria-label={publicCopy.directory}>
      {entries.map(({ id, label, count }) => (
        <a key={id} href={`${hrefPrefix}#${id}`} className={`tools-tab category-${id}${!hrefPrefix && active === id ? " is-active" : ""}`}
          aria-current={!hrefPrefix && active === id ? "location" : undefined}
          onClick={hrefPrefix ? undefined : event => {
            event.preventDefault();
            beforeNavigate?.();
            setActive(id);
            history.replaceState(null, "", `#${id}`);
            requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({
              block: "start",
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            }));
          }}>
          <span>{label}</span><span className="tools-tab-count">{count}</span>
        </a>
      ))}
    </nav>
  );
}
