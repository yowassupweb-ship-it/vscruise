"use client";

import Image from "next/image";
import { useId, useState } from "react";

import photoAssets from "@/lib/cruises/photo-assets.json";
import { withBasePath } from "@/lib/basePath";
import { skipImageOptimizer } from "@/lib/cruises/photo";
import { Collapse } from "./Disclosure";

const resolved: Record<string, string> = photoAssets;

/* Сколько тайлов мозаики видно сразу: первое фото крупно, восемь миниатюр (три ряда по три) и девятая плитка «+N». Так колонка с фото
   по высоте близка к колонке с текстом, а остальные снимки раскрываются плавно по нажатию. */
const FIRST = 9;

/* Набор фото, а не галерея: снимки видны сразу, без листания, стрелок и точек.
   strip   — ряд миниатюр одного размера (фото остановки под её текстом);
   mosaic  — первое фото крупно, остальные плиткой; если фото много, лишние свёрнуты за плиткой «+N».
   Нет фото, блока нет вовсе. Битые файлы скрываются, пустая рамка не остаётся. */
export default function PhotoSet({ photos, label, variant = "strip" }: { photos: string[]; label: string; variant?: "strip" | "mosaic" }) {
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const id = useId();
  const list = photos.filter((src) => !broken.has(src));
  if (!list.length) return null;

  const tile = (src: string, index: number, eager = false) => {
    const url = (() => { const u = resolved[src] || src; return u.startsWith("/") ? withBasePath(u) : u; })();
    return (
    <Image
      src={url}
      alt={`${label}${list.length > 1 ? `, фото ${index + 1}` : ""}`}
      fill
      sizes={variant === "mosaic" ? (index === 0 ? "(max-width: 960px) 100vw, 560px" : "(max-width: 560px) 50vw, 190px") : "(max-width: 560px) 50vw, 160px"}
      quality={70}
      unoptimized={skipImageOptimizer(url)}
      /* Вкладка с мозаикой скрыта, и «ленивые» картинки начали бы грузиться только после клика (фото с сервера
         Infoflot ресайзятся при первом показе, это секунды). Видимые плитки грузим заранее, с низким приоритетом,
         чтобы не мешать основной галерее; пока фото не пришло, на плитке заглушка-шиммер (page.css). */
      loading={eager || (variant === "mosaic" && index <= FIRST) ? "eager" : "lazy"}
      fetchPriority={index === 0 && eager ? "high" : variant === "mosaic" ? "low" : "auto"}
      onError={() => setBroken((prev) => new Set(prev).add(src))}
    />
    );
  };

  if (variant === "strip" || list.length <= FIRST + 1) {
    return (
      <ul className={`photoset photoset--${variant}`} data-count={list.length} aria-label={label}>
        {list.map((src, index) => <li key={src}>{tile(src, index, index === 0 && variant === "mosaic")}</li>)}
      </ul>
    );
  }

  const head = list.slice(0, FIRST);
  const more = list[FIRST];
  const rest = list.slice(FIRST + 1);
  return (
    <div className={`photoset-wrap disc${open ? " is-open" : ""}`}>
      <ul className="photoset photoset--mosaic" aria-label={label}>
        {head.map((src, index) => <li key={src}>{tile(src, index, index === 0)}</li>)}
        <li key={more}>
          {tile(more, FIRST)}
          {!open && (
            <button type="button" className="photoset__more" aria-expanded={false} aria-controls={id} onClick={() => setOpen(true)}>
              <span className="photoset__more-count" aria-hidden="true">+{list.length - FIRST}</span>
              <span className="visually-hidden">Показать ещё {list.length - FIRST} фото</span>
            </button>
          )}
        </li>
      </ul>
      <Collapse open={open} id={id}>
        <ul className="photoset photoset--mosaic photoset--rest" aria-label={`${label}, остальные фото`}>
          {rest.map((src, index) => <li key={src}>{tile(src, FIRST + 1 + index)}</li>)}
        </ul>
        <button type="button" className="photoset__less" onClick={() => setOpen(false)}>Свернуть</button>
      </Collapse>
    </div>
  );
}
