"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/* Правая колонка верха страницы круиза: её нижняя кромка стоит по нижней кромке главного фото галереи при любой длине названия.
   Высоту колонке задаёт фото (CSS, .cp-top__fit), заголовок ужимается по шагу в 1 px, пока всё не поместится.
   Не поместилось и при минимуме (узкий десктоп, длинный маршрут, цена в две строки): колонка растёт по содержимому
   (data-flow="natural"), чтобы ничего не наезжало на разделы ниже. На планшете и телефоне колонка раскрыта (display: contents), подгонки нет. */
const MIN_TITLE = 20;

export default function FitSide({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const title = el?.querySelector<HTMLElement>(".cp-intro__title");
    if (!el || !title) return;

    const fit = () => {
      title.style.removeProperty("font-size");
      delete el.dataset.flow;
      if (!el.clientHeight) return; // колонки в потоке нет: одноколоночная раскладка
      let size = parseFloat(getComputedStyle(title).fontSize);
      while (el.scrollHeight > el.clientHeight + 1 && size > MIN_TITLE) {
        size -= 1;
        title.style.fontSize = `${size}px`;
      }
      if (el.scrollHeight > el.clientHeight + 1) el.dataset.flow = "natural";
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, []);

  return <div className="cp-top__fit" ref={box}>{children}</div>;
}
