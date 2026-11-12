"use client";

import type { ReactNode } from "react";

import { openAskQuestionModal } from "@/lib/askQuestion";

/* Тонкая клиентская обёртка — тот же приём, что у CallbackButton.tsx:
   Faq.tsx остаётся серверным компонентом, а не целиком уходит в
   "use client" ради одного обработчика клика на одной кнопке. */
export default function AskQuestionButton({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => openAskQuestionModal()}>
      {children}
    </button>
  );
}
