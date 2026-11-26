"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/* Длинный текст, свёрнутый аккуратно: видны первые строки (высота --rm-h), снизу плавное затухание, под ним ссылка
   «Читать полностью» с треугольником. Без плашки и рамки: это не раскрывающийся блок, а продолжение текста.
   Раскрытие анимируется по высоте так же, как у Disclosure (Web Animations API, кривая корпсайта). Полный текст
   всегда в разметке: свёрнут только визуально, скринридер и поиск читают его целиком. */

const TIMING = { duration: 340, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" };

export default function ReadMore({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const collapsed = parseFloat(getComputedStyle(el).getPropertyValue("--rm-h")) || el.clientHeight;
    const running = el.getAnimations();
    const from = running.length ? el.getBoundingClientRect().height : open ? collapsed : el.scrollHeight;
    running.forEach((a) => a.cancel());
    el.animate([{ height: `${from}px` }, { height: `${open ? el.scrollHeight : collapsed}px` }], TIMING);
  }, [open]);

  return (
    <div className={`readmore${open ? " is-open" : ""}`}>
      <div className="readmore__body" id={id} ref={ref}>{children}</div>
      <button type="button" className="readmore__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {open ? "Свернуть" : "Читать полностью"}
        <span className="caret" aria-hidden="true" />
      </button>
    </div>
  );
}
