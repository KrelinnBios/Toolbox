"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";

export function Modal({ label, onClose, children, heading, wide = true, printable = false, dialogRef }: {
  label: string; onClose: () => void; children: ReactNode; heading?: ReactNode; wide?: boolean; printable?: boolean;
  dialogRef?: RefObject<HTMLDialogElement | null>;
}) {
  const localRef = useRef<HTMLDialogElement>(null);
  const ref = dialogRef ?? localRef;
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-modal-autofocus]")?.focus();
    }
    return () => { if (dialog?.open) dialog.close(); };
  }, [ref]);
  return <dialog ref={ref} aria-label={label} data-receipt={printable || undefined} className={wide ? "prototype-modal prototype-modal--wide" : "prototype-modal"}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    {heading}
    <div className="prototype-modal-body">{children}</div>
  </dialog>;
}
