"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { RailArrow } from "@/components/ui/RailArrow";

/* «Рекомендуем» — лента, как на apple.com: карточки в ряд, нативная
   прокрутка (палец, тачпад, колесо с Shift) и примагничивание по левому
   краю (scroll-snap). Лента бесконечная: после последней карточки идёт
   первая, а не упор в край и не перемотка назад. Для этого после
   монтирования карточки выводятся тремя наборами (до, основной, после), а
   когда лента замирает вне основного набора, позиция тихо переносится на
   ту же карточку в основном — глазом перенос не виден. Стрелки всегда
   активны и двигают ленту на карточку.

   Перенесено с корпсайта (components/tour/SimilarRail.tsx) без изменений логики.
   Все круизы — обычные ссылки в серверном HTML (CruiseSimilar.tsx), там
   набор один: роботу лишние копии ни к чему. Копии для листания — только
   в браузере и спрятаны от читалок и клавиатуры (aria-hidden, inert).
   Если карточек так мало, что набор не шире ленты, копий нет и лента
   листается обычным образом. Стили — page.css (.sim-rail). */

/* Копия карточки для листания: без фокуса и без озвучки. */
const asClone = (child: ReactNode, set: string): ReactNode =>
  isValidElement(child)
    ? cloneElement(child as ReactElement<Record<string, unknown>>, {
        key: `${set}-${(child as ReactElement).key}`,
        "aria-hidden": true,
        inert: true,
      })
    : child;

export default function SimilarRail({ children }: { children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);
  const count = Children.count(children);
  const [looped, setLooped] = useState(false);
  /* Ширина одного набора карточек вместе с промежутками; 0 — копий нет. */
  const setWidth = useRef(0);

  /* Копии нужны, только если один набор заметно шире ленты: иначе при
     переносе позиции были бы видны швы. */
  useEffect(() => {
    const el = listRef.current;
    if (!el || count < 2) return;
    const check = () => {
      const [a, b] = Array.from(el.children) as HTMLElement[];
      if (!a || !b) return;
      const set = (b.offsetLeft - a.offsetLeft) * count;
      setLooped(set > el.clientWidth * 1.15);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [count]);

  /* Без анимации и без примагничивания: переносим позицию на ту же
     карточку в основном наборе. */
  const jump = useCallback((to: number) => {
    const el = listRef.current;
    if (!el) return;
    el.style.scrollSnapType = "none";
    el.scrollLeft = to;
    requestAnimationFrame(() => {
      el.style.scrollSnapType = "";
    });
  }, []);

  /* Встали на основной набор при появлении копий и при смене ширины. */
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (!looped) {
      setWidth.current = 0;
      return;
    }
    const sync = () => {
      const kids = Array.from(el.children) as HTMLElement[];
      const w = kids[count] ? kids[count].offsetLeft - kids[0].offsetLeft : 0;
      if (!w) return;
      const prev = setWidth.current;
      setWidth.current = w;
      /* Сохраняем положение внутри набора, если ширина поменялась. */
      const offset = prev ? ((el.scrollLeft % prev) / prev) * w : 0;
      jump(w + offset);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [looped, count, jump]);

  /* Лента замерла вне основного набора — переносим внутрь. Ждём паузу, а
     не делаем это на каждый кадр: перенос посреди инерции на телефоне её
     обрывает. */
  useEffect(() => {
    const el = listRef.current;
    if (!el || !looped) return;
    let timer: ReturnType<typeof setTimeout>;
    const normalize = () => {
      const w = setWidth.current;
      if (!w) return;
      if (el.scrollLeft < w - 2) jump(el.scrollLeft + w);
      else if (el.scrollLeft >= 2 * w - 2) jump(el.scrollLeft - w);
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(normalize, 140);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      el.removeEventListener("scroll", onScroll);
    };
  }, [looped, jump]);

  /* Шаг — ширина карточки с промежутком, по второй карточке в ленте. */
  const scrollByCard = (dir: 1 | -1) => {
    const el = listRef.current;
    if (!el) return;
    /* Прыжок отложен паузой нормализации; если до края набора меньше шага,
       переносим заранее — иначе стрелка упёрлась бы в край копий. */
    const w = setWidth.current;
    if (w) {
      if (el.scrollLeft < w * 0.5) jump(el.scrollLeft + w);
      else if (el.scrollLeft > w * 2.5) jump(el.scrollLeft - w);
    }
    const [a, b] = Array.from(el.children) as HTMLElement[];
    const step = a && b ? b.offsetLeft - a.offsetLeft : (a?.offsetWidth ?? 280);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div className="sim-rail">
      <ul
        ref={listRef}
        className={`sim-rail__list${looped ? " is-fade-left is-fade-right" : " is-fade-right"}`}
        tabIndex={0}
        aria-label="Рекомендуем"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            scrollByCard(1);
          }
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            scrollByCard(-1);
          }
        }}
      >
        {looped && Children.map(children, (c) => asClone(c, "before"))}
        {children}
        {looped && Children.map(children, (c) => asClone(c, "after"))}
      </ul>
      <RailArrow dir="prev" className="rail-arrow--edge-prev" label="Предыдущие круизы" onClick={() => scrollByCard(-1)} />
      <RailArrow dir="next" className="rail-arrow--edge-next" label="Следующие круизы" onClick={() => scrollByCard(1)} />
    </div>
  );
}
