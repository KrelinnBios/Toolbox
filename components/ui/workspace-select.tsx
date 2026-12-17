"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";

type Option = { value: string; label: string };
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function WorkspaceSelect({ label, value, onChange, options, disabled = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly Option[];
  disabled?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<{ above: boolean; limit: number }>();
  const list = useRef<HTMLUListElement>(null);
  const ready = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);
  const available = ready && !disabled && options.length > 0;
  const expanded = available && open;
  const selected = options.findIndex(option => option.value === value);

  useEffect(() => {
    if (!expanded) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [expanded]);


  useLayoutEffect(() => {
    if (!expanded) return;
    const viewport = window.visualViewport;
    function fitMenu() {
      const anchor = trigger.current?.getBoundingClientRect();
      const menu = list.current;
      if (!anchor || !menu) return;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const roomAbove = anchor.top - top - 12;
      const roomBelow = bottom - anchor.bottom - 12;
      const needsMoreRoom = menu.scrollHeight + (menu.offsetHeight - menu.clientHeight) > roomBelow;
      const above = needsMoreRoom && roomAbove > roomBelow;
      const limit = Math.max(0, Math.floor(above ? roomAbove : roomBelow));
      setPlacement(previous => previous?.above === above && previous.limit === limit ? previous : { above, limit });
    }
    function onScroll(event: Event) {
      if (event.target !== list.current) fitMenu();
    }
    fitMenu();
    window.addEventListener("resize", fitMenu);
    window.addEventListener("scroll", onScroll, true);
    viewport?.addEventListener("resize", fitMenu);
    viewport?.addEventListener("scroll", fitMenu);
    return () => {
      window.removeEventListener("resize", fitMenu);
      window.removeEventListener("scroll", onScroll, true);
      viewport?.removeEventListener("resize", fitMenu);
      viewport?.removeEventListener("scroll", fitMenu);
    };
  }, [expanded, options.length]);

  useEffect(() => {
    const menu = list.current;
    const item = menu?.children[active] as HTMLElement | undefined;
    if (!expanded || !menu || !item) return;
    if (item.offsetTop < menu.scrollTop) menu.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = item.offsetTop + item.offsetHeight - menu.clientHeight;
    }
  }, [expanded, active, placement]);

  function show(index: number) {
    if (!available) return;
    setActive(index);
    setOpen(true);
  }

  function choose(index: number) {
    const option = options[index];
    setOpen(false);
    if (option && option.value !== value) onChange(option.value);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === "Tab") {
      setOpen(false);
      return;
    }
    if (key === "Escape" && expanded) {
      event.preventDefault();
      setOpen(false);
    } else if (key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
      event.preventDefault();
      const last = options.length - 1;
      if (!expanded) show(key === "End" ? last : key === "Home" ? 0 : selected >= 0 ? selected : key === "ArrowUp" ? last : 0);
      else setActive(index => key === "Home" ? 0 : key === "End" ? last : Math.max(0, Math.min(last, index + (key === "ArrowDown" ? 1 : -1))));
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (expanded) choose(active);
      else show(Math.max(selected, 0));
    } else if (key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const start = expanded ? active : selected;
      const ordered = [...options.slice(start + 1), ...options.slice(0, start + 1)];
      const match = ordered.find(option => option.label.toLocaleLowerCase().startsWith(key.toLocaleLowerCase()));
      if (match) {
        event.preventDefault();
        if (expanded) setActive(options.indexOf(match));
        else show(options.indexOf(match));
      }
    }
  }

  return <div className="workspace-select" ref={root} data-above={placement?.above || undefined}>
    <button ref={trigger} type="button" className="workspace-select-trigger" role="combobox"
      aria-label={label} aria-expanded={expanded} aria-controls={expanded ? id : undefined}
      aria-activedescendant={expanded && options[active] ? `${id}-${active}` : undefined}
      disabled={!available} onBlur={() => setOpen(false)} onKeyDown={handleKey}
      onClick={() => expanded ? setOpen(false) : show(Math.max(selected, 0))}>
      <span>{options[selected]?.label ?? label}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </button>
    {expanded && <ul id={id} ref={list} style={{ maxHeight: placement?.limit }} className="workspace-select-options" role="listbox" aria-label={label}>
      {options.map((option, index) => <li key={option.value} id={`${id}-${index}`}
        role="option" aria-selected={option.value === value} data-active={index === active || undefined}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>
        {option.label}
      </li>)}
    </ul>}
  </div>;
}
