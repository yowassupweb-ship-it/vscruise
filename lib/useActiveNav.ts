"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { NAV } from "@/lib/site";

/* Индекс активного пункта NAV для вкладок шапки (NavTabs.tsx).

   В выдаче раздел — это адрес страницы (посадочные, lib/landings.ts).
   На странице тура (/tour/…) своих параметров раздела нет, и раньше
   подсветка просто пропадала — человек терял, в каком разделе он был.
   Поэтому раздел выдачи запоминается в sessionStorage и на странице тура
   подсвечивается он же. Хранилище, а не query в ссылке карточки: адрес
   тура остаётся чистым (им делятся), а раздел — свойство вкладки, из
   которой пришли. Пришли на тур по прямой ссылке — «Все туры». */

const KEY = "nav-section";

const clean = (p: string) => p.replace(/\/+$/, "") || "/";

export function useActiveNav(): number {
  const pathname = clean(usePathname());
  const fromPath = NAV.findIndex((item) => item.href === pathname);
  const onResults = fromPath >= 0;
  const onTour = pathname.startsWith("/kruiz/") || pathname.startsWith("/tour/");
  const fromQuery = fromPath;

  /* Читается только в эффекте: на сервере sessionStorage нет, и первый
     клиентский рендер обязан совпасть с серверным. */
  const [remembered, setRemembered] = useState(-1);

  useEffect(() => {
    try {
      if (onResults && fromQuery >= 0) {
        sessionStorage.setItem(KEY, String(fromQuery));
      } else if (onTour) {
        const saved = Number(sessionStorage.getItem(KEY));
        setRemembered(Number.isInteger(saved) && NAV[saved] ? saved : 0);
      }
    } catch {
      /* приватный режим / заблокированное хранилище */
      if (onTour) setRemembered(0);
    }
  }, [onResults, onTour, fromQuery]);

  if (onResults) return fromQuery;
  if (onTour) return remembered;
  return -1;
}
