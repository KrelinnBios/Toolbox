"use client";

import { useId, useRef } from "react";

export function SearchBox({ value, onChange, label, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="tools-toolbar" aria-label={label}>
      <div className="tools-search toolbox-next-search">
        <label htmlFor={id} aria-label={label}>
          <svg className="tools-search-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-4.35-4.35" />
          </svg>
        </label>
        <input ref={input} id={id} type="search" value={value} onChange={event => onChange(event.currentTarget.value)}
          autoComplete="off" placeholder={placeholder} aria-label={label} />
        <button className="toolbox-clear" type="button" hidden={!value} aria-label="清空搜索"
          onClick={() => { onChange(""); input.current?.focus(); }}>×</button>
      </div>
    </div>
  );
}
