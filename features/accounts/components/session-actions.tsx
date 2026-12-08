"use client";

import { useState } from "react";
import type { Role } from "../../../src/shared/types";
import { afterLogin } from "../../../lib/auth/destination";
import { post } from "../api";

export function SessionActions({ role, devTools, active }: { role: Role; devTools?: boolean; active?: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = role === "admin" ? "user" : "admin";
  const account = role === "admin" ? "管理后台" : "订单流水";
  return <>
    <a className="tools-sidebar-link tools-sidebar-policy" href="/privacy" aria-label="隐私政策" title="隐私政策"
      aria-current={active === "/privacy" ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Zm0 5a3 3 0 0 0-3 3v1H8v5h8v-5h-1v-1a3 3 0 0 0-3-3Zm1.5 4v-1a1.5 1.5 0 1 0-3 0v1h3Z" /></svg>
    </a>
    <a className="tools-sidebar-link tools-sidebar-policy" href="/terms" aria-label="服务条款" title="服务条款"
      aria-current={active === "/terms" ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M7 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-6-6H7Zm6 2.5V8h3.5L13 4.5ZM8 11v1.5h8V11H8Zm0 4v1.5h8V15H8Z" /></svg>
    </a>
    {devTools && <button type="button" className="tools-sidebar-link" onClick={async () => {
      try {
        await post("/api/auth/dev-role", { role: toggle });
        location.assign(afterLogin(toggle));
      } catch (err) { setError(String(err)); }
    }}>{toggle === "admin" ? "切到管理员" : "切到用户"}</button>}
    <a className={`tools-sidebar-link prototype-user is-signed-in${role === "admin" ? " is-admin" : ""}`}
      href={afterLogin(role)} aria-label={account} title={account}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4.4 0-8 2-8 4.5V21h16v-2.5C20 16 16.4 14 12 14Z" /></svg>
    </a>
    <button type="button" className="tools-sidebar-link" aria-label="退出登录" title="退出登录" disabled={busy} onClick={async () => {
      setBusy(true);
      setError("");
      try {
        await post("/api/auth/logout", {});
        location.assign("/");
      } catch (err) { setError(String(err)); setBusy(false); }
    }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H5v16h6M9 12h12m-4-4 4 4-4 4" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
    {error && <span className="prototype-toast" data-tone="warn" role="alert">{error}</span>}
  </>;
}
