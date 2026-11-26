"use client";

import type { ReactNode } from "react";

import { openCruiseLead, type CruiseLeadContext } from "@/lib/cruiseLead";
import "./cruise-lead-button.css";

/* Кнопка, открывающая модалку заявки на круиз с нужной глубиной (lib/cruiseLead.ts). На странице круиза это ссылка на
   форму внизу (#cr-booking): без скриптов она по-прежнему прокручивает к форме, со скриптами открывает модалку на месте. */
export default function CruiseLeadButton({
  context,
  className,
  children,
  id,
  href,
  label,
}: {
  context: CruiseLeadContext;
  className?: string;
  children: ReactNode;
  id?: string;
  /* Есть — рисуем ссылку (фолбэк без JS), нет — кнопку. */
  href?: string;
  label?: string;
}) {
  const open = (e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    openCruiseLead(context);
  };
  return href ? (
    <a id={id} className={className} href={href} onClick={open} aria-label={label} aria-haspopup="dialog">
      {children}
    </a>
  ) : (
    <button id={id} className={className} type="button" onClick={open} aria-label={label} aria-haspopup="dialog">
      {children}
    </button>
  );
}
