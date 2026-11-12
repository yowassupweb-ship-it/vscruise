"use client";

import type { ReactNode } from "react";

import { openCallbackModal, type CallbackModalContext } from "@/lib/callbackModal";

/* Кнопка вызова модалки заявки — тонкая клиентская обёртка, чтобы
   Hero.tsx и Legal.tsx (иначе полностью серверные компоненты) не
   пришлось целиком переводить в "use client" ради одного обработчика
   клика. TourDetail.tsx уже клиентский — использует тот же компонент
   просто для единообразия с остальными двумя местами. */
export default function CallbackButton({
  className,
  children,
  tour,
}: {
  className?: string;
  children: ReactNode;
  tour?: CallbackModalContext;
}) {
  return (
    <button type="button" className={className} onClick={() => openCallbackModal(tour ?? null)}>
      {children}
    </button>
  );
}
