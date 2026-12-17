"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "../../../components/ui/modal";
import { loginPage } from "../../../lib/auth/destination";
import { LoginForm } from "./login-form";

export function LoginEntry({ className, label = "提交网站", next, initialOpen = false, openOnApply = false }: {
  className: string; label?: string; next?: string; initialOpen?: boolean; openOnApply?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const trigger = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!openOnApply) return;
    const openForAnchor = () => { if (location.hash === "#apply") setOpen(true); };
    openForAnchor();
    window.addEventListener("hashchange", openForAnchor);
    return () => window.removeEventListener("hashchange", openForAnchor);
  }, [openOnApply]);

  function dismiss() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus();
  }

  return <>
    <a ref={trigger} className={className} href={loginPage(next)} aria-haspopup="dialog" onClick={event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setOpen(true);
    }}>{label}</a>
    {open && <Modal dialogRef={dialog} label="登录 / 注册" wide={false} className="prototype-login-modal" onClose={dismiss}
      heading={<div className="prototype-modal-head">
        <h2>登录 / 注册</h2>
        <button className="prototype-modal-close" type="button" aria-label="关闭" onClick={dismiss}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
        </button>
      </div>}>
      <LoginForm next={next} onSuccess={() => setOpen(false)} />
    </Modal>}
  </>;
}
