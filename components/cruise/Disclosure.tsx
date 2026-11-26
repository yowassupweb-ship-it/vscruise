"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/* Раскрывающийся блок. Перенесено с корпсайта (components/tour/TourProgram.tsx, DayCollapse):
   кнопка с aria-expanded вместо <details>, потому что у <details> переход display:none → block мгновенный.
   Высота анимируется через Web Animations API: измеряется по содержимому и ведётся явно, одинаково во всех
   движках (grid-template-rows 0fr → 1fr Safari на iPhone не анимирует). Повторное нажатие посреди анимации
   подхватывает её с текущей высоты. Конечное состояние держит CSS (height: 0 / auto). Содержимое остаётся в HTML
   всегда (для поиска и роботов), закрытое недоступно клавиатуре и скринридеру (inert). Стрелка — залитый
   треугольник 14×8, поворачивается на 180° (.caret). При prefers-reduced-motion анимации нет, состояния остаются. */

const TIMING = { duration: 340, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" };

export function Collapse({ open, id, children }: { open: boolean; id: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const el = ref.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const running = el.getAnimations();
    /* scrollHeight контейнера, а не вложенного блока: в нём учтены и поля содержимого. */
    const full = el.scrollHeight;
    const from = running.length ? el.getBoundingClientRect().height : open ? 0 : full;
    running.forEach((a) => a.cancel());
    inner.getAnimations().forEach((a) => a.cancel());
    const to = open ? full : 0;

    el.animate([{ height: `${from}px` }, { height: `${to}px` }], TIMING);
    /* Прозрачность длится столько же, сколько высота: при закрытии текст гаснет за первые 60 %
       и остаётся невидимым до конца, иначе в последние кадры он снова вспыхивает. */
    inner.animate(
      open
        ? [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }]
        : [{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }],
      TIMING,
    );
  }, [open]);

  return (
    <div className="disc__collapse" id={id} ref={ref} inert={!open}>
      <div className="disc__inner" ref={innerRef}>
        {children}
      </div>
    </div>
  );
}

export default function Disclosure({
  summary,
  children,
  className = "",
  headClassName = "",
  arrowClassName = "",
  defaultOpen = false,
}: {
  /** Содержимое строки-кнопки (слева от стрелки). */
  summary: ReactNode;
  children: ReactNode;
  /** Класс обёртки: на ней же ставится .is-open. */
  className?: string;
  headClassName?: string;
  arrowClassName?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`disc${open ? " is-open" : ""}${className ? ` ${className}` : ""}`}>
      <button type="button" className={`disc__head${headClassName ? ` ${headClassName}` : ""}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {summary}
        <span className={`disc__arrow${arrowClassName ? ` ${arrowClassName}` : ""}`} aria-hidden="true">
          <span className="caret" />
        </span>
      </button>
      <Collapse open={open} id={id}>{children}</Collapse>
    </div>
  );
}
