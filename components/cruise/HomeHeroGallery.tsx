"use client";

import { useEffect, useRef, useState } from "react";
import CruiseGallery, { type GalleryImage } from "./CruiseGallery";

const LAST_SHIP = "cruise-home-hero-ship";

export default function HomeHeroGallery({ images, initialIndex }: { images: GalleryImage[]; initialIndex: number }) {
  const [override, setOverride] = useState<number>();
  const lastShown = useRef<string>(undefined);

  useEffect(() => {
    if (!images.length) return;
    let active = true;

    function select(restored: boolean) {
      let previous = lastShown.current;
      try {
        previous = sessionStorage.getItem(LAST_SHIP) ?? previous;
      } catch {
        // В закрытом хранилище помним последний кадр до ухода со страницы.
      }

      let next = initialIndex;
      if (restored || images[next].src === previous) {
        const options = images.flatMap(({ src }, i) => src === previous ? [] : [i]);
        if (options.length) next = options[Math.floor(Math.random() * options.length)];
      }
      lastShown.current = images[next].src;
      setOverride(next === initialIndex ? undefined : next);
      try {
        sessionStorage.setItem(LAST_SHIP, lastShown.current);
      } catch {}
    }

    // Отменяем пробный запуск React, но выбираем заново при возврате на страницу.
    queueMicrotask(() => { if (active) select(false); });
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) select(true);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [images, initialIndex]);

  const start = override ?? initialIndex;
  const ordered = start === 0 ? images : [...images.slice(start), ...images.slice(0, start)];
  return <CruiseGallery key={ordered[0]?.src} images={ordered} banner priority />;
}
