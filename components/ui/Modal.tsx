"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export default function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; trigger?.focus(); };
  }, [open]);
  return <dialog ref={ref} className="ui-modal" aria-labelledby={titleId}
    onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="ui-modal__content"><header className="ui-modal__header"><h2 id={titleId}>{title}</h2>
      <button type="button" className="btn btn-quiet" onClick={onClose}>Закрыть</button></header>{children}</div>
  </dialog>;
}
