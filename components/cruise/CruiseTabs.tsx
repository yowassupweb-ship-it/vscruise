"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { MAX_CHAT_URL } from "@/lib/site";
import { withBasePath } from "@/lib/basePath";

/* Разделы страницы круиза. Перенесено с корпсайта один в один (components/tour/TourTabs.tsx):
   вкладки «с линией», одна планка (.tourtabs__ink) переезжает от вкладки к вкладке, колесо мыши над полосой
   листает её вбок, адрес следует за вкладкой (#cr-cabins), якорь из адреса открывает нужный раздел.
   Добавлено поверх корпсайта: стрелки, Home и End переключают вкладки (WAI-ARIA tabs), активная вкладка одна в Tab-порядке. */
export type CruiseTab = { id: string; label: string; content: ReactNode };

const CABINS_TAB = "cr-cabins";

export default function CruiseTabs({ tabs }: { tabs: CruiseTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const panelsRef = useRef<HTMLDivElement>(null);
  const previousPanelHeight = useRef<number | null>(null);
  const heightAnimation = useRef<Animation | null>(null);
  const [ink, setInk] = useState<{ left: number; width: number } | null>(null);
  const [ready, setReady] = useState(false);

  /* Якорь из адреса: открыть вкладку. Страницу при загрузке не двигаем, только при переходе по ссылке
     с якорем внутри открытой страницы (hashchange). Зависимость — строка из id, а не массив. */
  const ids = tabs.map((t) => t.id).join("|");
  useLayoutEffect(() => {
    const open = (scroll: boolean) => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id || !ids.split("|").includes(id)) return;
      setActive(id);
      if (scroll) requestAnimationFrame(() => rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
    };
    open(false);
    const onHash = () => open(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [ids]);

  /* Планка под активной вкладкой измеряется по реальным размерам (жирный шрифт делает вкладку шире).
     Первый замер без анимации (ready), чтобы планка не «выезжала» при загрузке. */
  const measure = () => {
    const el = barRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (el) setInk({ left: el.offsetLeft, width: el.offsetWidth });
  };
  useLayoutEffect(measure, [active]);

  useLayoutEffect(() => {
    const panels = panelsRef.current;
    const from = previousPanelHeight.current;
    previousPanelHeight.current = null;
    if (!panels || from === null) return;

    heightAnimation.current?.cancel();
    const to = panels.getBoundingClientRect().height;
    if (from === to) return;

    const tokens = getComputedStyle(panels);
    const duration = tokens.getPropertyValue("--dur-tab-panel").trim();
    heightAnimation.current = panels.animate(
      [{ height: `${from}px`, overflow: "clip" }, { height: `${to}px`, overflow: "clip" }],
      {
        duration: Number.parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000),
        easing: tokens.getPropertyValue("--ease-tab-resize").trim(),
      },
    );
  }, [active]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const onWheel = (e: WheelEvent) => {
      if (bar.scrollWidth <= bar.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = bar.scrollWidth - bar.clientWidth;
      const atEdge = (e.deltaY < 0 && bar.scrollLeft <= 0) || (e.deltaY > 0 && bar.scrollLeft >= max - 1);
      if (atEdge) return;
      e.preventDefault();
      bar.scrollLeft += e.deltaY;
    };
    bar.addEventListener("wheel", onWheel, { passive: false });
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    document.fonts?.ready.then(measure);
    const raf = requestAnimationFrame(() => setReady(true));
    return () => {
      bar.removeEventListener("wheel", onWheel);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!tabs.length) return null;
  const current = tabs.some((t) => t.id === active) ? active : tabs[0].id;

  function select(id: string, el?: HTMLElement | null) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Список кают заметно меняет высоту страницы. При быстром переключении берём высоту текущего кадра.
    if (id !== current && (id === CABINS_TAB || current === CABINS_TAB || heightAnimation.current?.playState === "running")) {
      if (reduceMotion) heightAnimation.current?.cancel();
      else previousPanelHeight.current = panelsRef.current?.getBoundingClientRect().height ?? null;
    }
    setActive(id);
    /* replaceState, а не pushState: каждое переключение не должно засорять «Назад». */
    window.history.replaceState(null, "", `#${id}`);
    (el ?? document.getElementById(`tab-${id}`))?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduceMotion ? "instant" : "smooth" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const next = event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : -1;
    if (next < 0) return;
    event.preventDefault();
    select(tabs[next].id);
    document.getElementById(`tab-${tabs[next].id}`)?.focus({ preventScroll: true });
  }

  return (
    <div className="tourtabs" ref={rootRef}>
      <noscript><style>{".tourtabs__bar{display:none}.tourtabs .tourtabs__panel:not(.is-active){display:block}"}</style></noscript>
      <div className="tourtabs__bar" role="tablist" aria-label="Разделы круиза" ref={barRef}>
        {tabs.map((t, index) => (
          <button
            key={t.id}
            className="tab"
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={current === t.id}
            aria-controls={t.id}
            tabIndex={current === t.id ? 0 : -1}
            onClick={(e) => select(t.id, e.currentTarget)}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            {t.label}
          </button>
        ))}
        <span
          className={`tourtabs__ink${ready ? " is-ready" : ""}`}
          aria-hidden="true"
          style={ink ? { width: ink.width, transform: `translateX(${ink.left}px)` } : { opacity: 0 }}
        />
        {MAX_CHAT_URL !== "#" && (
          <a className="tourtabs__max" href={MAX_CHAT_URL} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={withBasePath("/assets/icons/apps/max.png")} alt="" width={32} height={32} />
            Написать в МАКС
          </a>
        )}
      </div>
      <div className="tourtabs__panels" ref={panelsRef}>
        {tabs.map((t) => (
          <div key={t.id} className={`tourtabs__panel${current === t.id ? " is-active" : ""}`} id={t.id} role="tabpanel" aria-labelledby={`tab-${t.id}`}>
            {t.content}
          </div>
        ))}
      </div>
    </div>
  );
}
