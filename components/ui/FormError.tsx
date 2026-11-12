import type { ReactNode } from "react";

/* Подсказка об ошибке под полем формы — один вид для всех форм сайта
   (стиль .field__err из styles/ds.css: красный 13 px). Тексты — в
   lib/formMessages.ts. */
export default function FormError({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`field__err ${className}`.trim()} role="alert">
      {children}
    </span>
  );
}
