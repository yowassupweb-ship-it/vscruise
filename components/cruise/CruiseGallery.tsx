"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import photoAssets from "@/lib/cruises/photo-assets.json";
import CruiseScene from "./CruiseScene";
import "./gallery.css";

export type GalleryImage = { src: string; alt: string; caption?: string; href?: string };

const resolvedPhotos: Record<string, string> = photoAssets;

export default function CruiseGallery({
  images, priority = false, banner = false, label = "Фотографии", compact = false, sizes,
}: {
  images: GalleryImage[]; priority?: boolean; banner?: boolean; label?: string; compact?: boolean; sizes?: string;
}) {
  /* В галерее с priority (баннер главной, верх страницы круиза) показан один кадр, из-за него выглядывают ещё два на 24 px.
     Их картинки не нужны для первой отрисовки, а 130–200 КБ делят канал с главным кадром (на мобильной сети LCP терял секунды).
     Пока страница не загрузилась и процессор не освободился, выглядывающие кадры идут без картинки (фон и затемнение те же). */
  const [ready, setReady] = useState(!priority);
  useEffect(() => {
    if (ready) return;
    const go = () => setReady(true);
    const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 800));
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => window.removeEventListener("load", idle);
  }, [ready]);
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string>();
  const [leaving, setLeaving] = useState<string>();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const skipClick = useRef(false);
  const list = images.filter(({ src }) => !broken.has(src));
  const count = list.length;
  const index = Math.max(0, list.findIndex(({ src }) => src === selected));
  const current = list[index];
  const imageSizes = sizes ?? (banner ? "(max-width: 1250px) 100vw, 1150px" : compact ? "(max-width: 720px) 88vw, 420px" : "(max-width: 960px) 100vw, 600px");

  function show(raw: number) {
    if (count < 2) return;
    const next = list[(raw % count + count) % count];
    if (next.src === current.src) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setLeaving(current.src);
    setSelected(next.src);
  }

  return (
    <div className={`cp-gallery${banner ? " cp-gallery--banner" : ""}${compact ? " cp-gallery--compact" : ""}`}>
      <div
        className="cp-gallery__stack"
        data-multiple={count > 1}
        role="group"
        aria-roledescription="галерея"
        aria-label={label}
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          show(index + (event.key === "ArrowRight" ? 1 : -1));
        }}
        onPointerDown={(event) => {
          skipClick.current = false;
          if (event.pointerType !== "mouse") swipe.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start || count < 2) return;
          const dx = event.clientX - start.x;
          if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
          skipClick.current = true;
          show(index + (dx < 0 ? 1 : -1));
        }}
        onClickCapture={(event) => {
          if (!skipClick.current) return;
          skipClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="cp-gallery__viewport">
          {!current && <div className="cp-gallery__frame cp-gallery__fallback" aria-hidden="true"><CruiseScene compact /></div>}
          {list.map((item, position) => {
            const depth = (position - index + count) % count;
            const exiting = leaving === item.src && depth !== 0;
            if (depth > 2 && !exiting) return null;
            const visible = depth === 0;
            const src = resolvedPhotos[item.src] || item.src;
            const preload = priority && item.src === images[0]?.src;
            return (
              <div
                key={item.src}
                className={`cp-gallery__frame${exiting ? " cp-gallery__frame--leaving" : ""}`}
                style={{ "--depth": Math.min(depth, 2), zIndex: exiting ? 4 : 3 - depth } as CSSProperties}
                aria-hidden={!visible}
                inert={!visible}
                onAnimationEnd={() => { if (exiting) setLeaving((src) => src === item.src ? undefined : src); }}
              >
                {/* Срочно нужен только первый кадр. Выглядывающие из-за него (depth 1 и 2) грузятся лениво и с низким приоритетом:
                    раньше priority гнал все три фото разом, и 150 КБ лишних байт конкурировали с главной картинкой (LCP). */}
                {(visible || ready) && (
                  <Image src={src} alt={visible ? item.alt : ""} fill sizes={imageSizes} quality={banner ? 70 : 75}
                    preload={preload} loading={preload ? undefined : priority && visible ? "eager" : "lazy"}
                    fetchPriority={preload ? "high" : visible && priority ? undefined : "low"}
                    onError={() => setBroken((previous) => new Set(previous).add(item.src))} />
                )}
                {item.caption && (item.href
                  ? <Link className="cp-gallery__caption" href={item.href}>{item.caption}</Link>
                  : <span className="cp-gallery__caption">{item.caption}</span>)}
              </div>
            );
          })}
          {count > 1 && (
            <>
              <button type="button" className="cp-gallery__nav cp-gallery__nav--prev" onClick={() => show(index - 1)} aria-label="Предыдущее фото">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10H4.5M9.5 4.8 4.3 10l5.2 5.2" /></svg>
              </button>
              <button type="button" className="cp-gallery__nav cp-gallery__nav--next" onClick={() => show(index + 1)} aria-label="Следующее фото">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11.5M10.5 4.8 15.7 10l-5.2 5.2" /></svg>
              </button>
              <span className="cp-gallery__count" aria-live="polite">{index + 1} / {count}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
