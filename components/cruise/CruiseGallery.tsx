"use client";

import Image from "next/image";
import { useState } from "react";

import CruiseScene from "./CruiseScene";

export type GalleryImage = { src: string; alt: string };

/* Галерея: крупный кадр и лента миниатюр. Кадр не прыгает при смене (фиксированное соотношение сторон),
   стрелки и миниатюры — кнопки с подписями, клавиатура работает штатно. Не загрузившееся фото пропускается. */
export default function CruiseGallery({ images, priority = false }: { images: GalleryImage[]; priority?: boolean }) {
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const list = images.filter((i) => !broken.has(i.src));
  const [index, setIndex] = useState(0);
  const current = list[Math.min(index, list.length - 1)];
  const go = (d: number) => setIndex((i) => (i + d + list.length) % list.length);
  const fail = (src: string) => setBroken((b) => new Set(b).add(src));

  return (
    <div className="cp-gallery" role="group" aria-roledescription="галерея" aria-label="Фотографии">
      <div className="cp-gallery__frame">
        <div className="cp-gallery__fallback" aria-hidden="true">
          <CruiseScene compact />
        </div>
        {current && (
          <Image key={current.src} src={current.src} alt={current.alt} fill sizes="(max-width: 960px) 100vw, 720px" quality={75} priority={priority} onError={() => fail(current.src)} />
        )}
        {list.length > 1 && (
          <>
            <button type="button" className="cp-gallery__nav cp-gallery__nav--prev" onClick={() => go(-1)} aria-label="Предыдущее фото">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
            </button>
            <button type="button" className="cp-gallery__nav cp-gallery__nav--next" onClick={() => go(1)} aria-label="Следующее фото">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
            </button>
            <span className="cp-gallery__count" aria-live="polite">
              {Math.min(index, list.length - 1) + 1} / {list.length}
            </span>
          </>
        )}
      </div>
      {list.length > 1 && (
        <ul className="cp-gallery__thumbs">
          {list.slice(0, 12).map((img, i) => (
            <li key={img.src}>
              <button type="button" className={i === index ? "is-active" : ""} aria-pressed={i === index} aria-label={`Фото ${i + 1}: ${img.alt}`} onClick={() => setIndex(i)}>
                <Image src={img.src} alt="" fill sizes="96px" quality={60} onError={() => fail(img.src)} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
