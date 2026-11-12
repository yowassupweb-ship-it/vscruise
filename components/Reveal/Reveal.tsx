"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

/* Появление блока при первом скролле до него.

   Раньше каждый блок приходил в HTML с opacity: 0 и становился видимым
   только после того, как загрузится и выполнится JS. На медленной сети
   это выглядело как пустое место на первом экране («место блока видно,
   а его самого нет — надо пролистать»), а на быстрой — как второе
   появление уже отрисованного блока.

   Теперь наоборот: в HTML блок всегда видим. Прятать его для анимации
   можно только если он целиком ниже экрана в момент гидратации — тогда
   посетитель ничего не теряет, а блок проявится, когда до него дойдут.
   Всё, что уже на экране (или выше), так и остаётся видимым.
   useLayoutEffect — чтобы решение принималось до ближайшей отрисовки. */
type Phase = "static" | "armed" | "shown";

export default function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("static");

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setPhase("armed");
    const io = new IntersectionObserver(
      ([entry]) => {
        /* Прокрутили мимо раньше, чем сработал наблюдатель (якорь, End),
           — тоже показываем, иначе блок остался бы невидимым выше экрана. */
        if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
          setPhase("shown");
          io.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const cls = phase === "static" ? "" : phase === "armed" ? " reveal" : " reveal reveal--visible";
  return (
    <div ref={ref} className={`${cls.trim()}${className ? ` ${className}` : ""}` || undefined}>
      {children}
    </div>
  );
}
