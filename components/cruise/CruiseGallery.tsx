"use client";

import Image from "next/image";
import { withBasePath } from "@/lib/basePath";
import { skipImageOptimizer } from "@/lib/cruises/photo";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import photoAssets from "@/lib/cruises/photo-assets.json";
import CruiseScene from "./CruiseScene";
import Stars from "./Stars";
import "./gallery.css";

export type GalleryImage = { src: string; alt: string; caption?: string; href?: string; stars?: number };

const resolvedPhotos: Record<string, string> = photoAssets;

function Caption({ image }: { image: GalleryImage }) {
  return <>{image.caption}{image.stars && image.stars > 0 ? <Stars n={image.stars} /> : null}</>;
}

function PhotoArrow({ previous = false }: { previous?: boolean }) {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d={previous ? "M16 10H4.5M9.5 4.8 4.3 10l5.2 5.2" : "M4 10h11.5M10.5 4.8 15.7 10l-5.2 5.2"} /></svg>;
}

export default function CruiseGallery({
  images, priority = false, banner = false, label = "Фотографии", compact = false, sizes, fullscreen = false, favorite,
}: {
  images: GalleryImage[]; priority?: boolean; banner?: boolean; label?: string; compact?: boolean; sizes?: string; fullscreen?: boolean;
  favorite?: ReactNode;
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
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerFailed, setViewerFailed] = useState<string>();
  const [preview, setPreview] = useState<{ src: string; left: number }>();
  const viewerRef = useRef<HTMLDialogElement>(null);
  const closeViewerRef = useRef<HTMLButtonElement>(null);
  const positionsRef = useRef<HTMLDivElement>(null);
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
    if (!viewerOpen && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setLeaving(current.src);
    setSelected(next.src);
  }

  useEffect(() => {
    if (viewerOpen) closeViewerRef.current?.focus({ preventScroll: true });
  }, [viewerOpen]);

  useEffect(() => {
    if (!viewerOpen) return;
    const positions = positionsRef.current;
    const active = positions?.querySelector("[aria-current='true']");
    if (!positions || !active) return;
    const track = positions.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < track.left) positions.scrollBy({ left: item.left - track.left });
    else if (item.right > track.right) positions.scrollBy({ left: item.right - track.right });
  }, [viewerOpen, index]);

  function previewPhoto(item: GalleryImage, button: HTMLButtonElement) {
    const track = positionsRef.current?.getBoundingClientRect();
    if (!track) return;
    const rect = button.getBoundingClientRect();
    setPreview({ src: resolvedPhotos[item.src] || item.src, left: rect.left + rect.width / 2 - track.left });
  }

  function showViewer() {
    const viewer = viewerRef.current;
    if (!viewer || viewer.open) return;
    setLeaving(undefined);
    setViewerFailed(undefined);
    setPreview(undefined);
    viewer.showModal();
    setViewerOpen(true);
  }

  function onArrowKey(event: KeyboardEvent) {
    if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    show(index + (event.key === "ArrowRight" ? 1 : -1));
  }

  function onSwipeStart(event: PointerEvent) {
    skipClick.current = false;
    if ((event.target as Element).closest("button")) return;
    if (event.pointerType !== "mouse") swipe.current = { x: event.clientX, y: event.clientY };
  }

  function onSwipeEnd(event: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || count < 2) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
    skipClick.current = true;
    show(index + (dx < 0 ? 1 : -1));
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
        onKeyDown={onArrowKey}
        onPointerDown={onSwipeStart}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={onSwipeEnd}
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
            const rawSrc = resolvedPhotos[item.src] || item.src;
            const src = rawSrc.startsWith("/") ? withBasePath(rawSrc) : rawSrc;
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
                    unoptimized={skipImageOptimizer(src)}
                    preload={preload} loading={preload ? undefined : priority && visible ? "eager" : "lazy"}
                    fetchPriority={preload ? "high" : visible && priority ? undefined : "low"}
                    onError={() => setBroken((previous) => new Set(previous).add(item.src))} />
                )}
                {item.caption && (item.href
                  ? <Link className="cp-gallery__caption" href={item.href}><Caption image={item} /></Link>
                  : <span className="cp-gallery__caption"><Caption image={item} /></span>)}
              </div>
            );
          })}
          {fullscreen && current && (
            <button type="button" className="cp-gallery__expand" aria-label="На весь экран" aria-haspopup="dialog" onClick={showViewer}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3.75 9V6.5A2.75 2.75 0 0 1 6.5 3.75H9 M15 3.75h2.5a2.75 2.75 0 0 1 2.75 2.75V9 M20.25 15v2.5a2.75 2.75 0 0 1-2.75 2.75H15 M9 20.25H6.5a2.75 2.75 0 0 1-2.75-2.75V15"
                  stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          {favorite}
          {count > 1 && (
            <>
              <button type="button" className="cp-gallery__nav cp-gallery__nav--prev" onClick={() => show(index - 1)} aria-label="Предыдущее фото">
                <PhotoArrow previous />
              </button>
              <button type="button" className="cp-gallery__nav cp-gallery__nav--next" onClick={() => show(index + 1)} aria-label="Следующее фото">
                <PhotoArrow />
              </button>
              <span className="cp-gallery__count" aria-live="polite">{index + 1} / {count}</span>
            </>
          )}
        </div>
      </div>
      {fullscreen && (
        <dialog ref={viewerRef} className="cp-gallery-viewer" aria-label={label} onKeyDown={onArrowKey}
          onClose={() => { if (!viewerRef.current?.open) setViewerOpen(false); }}>
          {viewerOpen && (
            <>
              <div className="cp-gallery-viewer__bar">
                <span>{label}</span>
                <button ref={closeViewerRef} type="button" className="cp-gallery-viewer__control" aria-label="Закрыть галерею"
                  onClick={() => viewerRef.current?.close()}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
                </button>
              </div>
              <div className="cp-gallery-viewer__stage" onPointerDown={onSwipeStart} onPointerUp={onSwipeEnd}
                onPointerCancel={() => { swipe.current = null; }}>
                {current && viewerFailed !== current.src ? (
                  <div className="cp-gallery-viewer__photo" key={current.src}>
                    <Image src={(() => { const u = resolvedPhotos[current.src] || current.src; return u.startsWith("/") ? withBasePath(u) : u; })()} alt={current.alt}
                      fill sizes="100vw" quality={75} unoptimized={skipImageOptimizer(current.src)} loading="eager" draggable={false}
                      onLoad={({ currentTarget: img }) => {
                        if (img.naturalHeight) img.parentElement?.style.setProperty("--photo-ratio", String(img.naturalWidth / img.naturalHeight));
                      }}
                      onError={() => setViewerFailed(current.src)} />
                  </div>
                ) : <p role="status">Фото не загрузилось.</p>}
                {count > 1 && (
                  <>
                    <button type="button" className="cp-gallery-viewer__control cp-gallery-viewer__arrow cp-gallery-viewer__arrow--prev"
                      aria-label="Предыдущее фото" onClick={() => show(index - 1)}><PhotoArrow previous /></button>
                    <button type="button" className="cp-gallery-viewer__control cp-gallery-viewer__arrow cp-gallery-viewer__arrow--next"
                      aria-label="Следующее фото" onClick={() => show(index + 1)}><PhotoArrow /></button>
                  </>
                )}
              </div>
              <div className="cp-gallery-viewer__foot">
                {current?.caption && (current.href
                  ? <Link href={current.href} onClick={() => viewerRef.current?.close()}><Caption image={current} /></Link>
                  : <span><Caption image={current} /></span>)}
                {count > 1 && (
                  <div className="cp-gallery-viewer__navigation">
                    {preview && (
                      <div className="cp-gallery-viewer__preview" style={{ "--preview-left": `${preview.left}px` } as CSSProperties} aria-hidden="true">
                        <Image key={preview.src} src={preview.src.startsWith("/") ? withBasePath(preview.src) : preview.src} alt="" fill sizes="144px" unoptimized={skipImageOptimizer(preview.src)} onError={() => setPreview(undefined)} />
                      </div>
                    )}
                    <div ref={positionsRef} className="cp-gallery-viewer__positions" role="group" aria-label="Выбор фотографии"
                      onScroll={() => setPreview(undefined)}>
                      {list.map((item, position) => (
                        <button key={item.src} type="button" className="cp-gallery-viewer__position"
                          aria-label={`Фото ${position + 1} из ${count}`} aria-current={position === index || undefined}
                          onPointerEnter={(event) => { if (event.pointerType === "mouse") previewPhoto(item, event.currentTarget); }}
                          onPointerLeave={() => setPreview(undefined)}
                          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) previewPhoto(item, event.currentTarget); }}
                          onBlur={() => setPreview(undefined)}
                          onClick={() => { show(position); setPreview(undefined); }} />
                      ))}
                    </div>
                  </div>
                )}
                {count > 1 && <span aria-live="polite" aria-atomic="true">{index + 1} / {count}</span>}
              </div>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
