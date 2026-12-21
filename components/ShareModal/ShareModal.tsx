"use client";

import { useEffect, useRef, useState } from "react";

import { onOpenShareModal, type ShareTarget } from "@/lib/shareModal";
import { withBasePath } from "@/lib/basePath";

/* Окно «Поделиться»: ВКонтакте, Одноклассники, МАКС, Телеграм, почта,
   копирование ссылки. Одно на весь сайт, открывается по CustomEvent
   (lib/shareModal.ts). Нативный <dialog>: Esc и фокус-ловушка из коробки,
   клик по фону закрывает.

   МАКС: у мессенджера нет публичного веб-адреса «поделиться», поэтому
   плитка копирует ссылку и подсказывает вставить её в чат. Когда такой
   адрес появится — заменить на обычную ссылку в SHARE_LINKS. */

type Tile = {
  id: string;
  label: string;
  /* Объёмный значок из public/assets/icons/apps. */
  img: string;
  href?: (url: string, title: string) => string;
  copyOnly?: boolean;
};

const enc = encodeURIComponent;

const TILES: Tile[] = [
  { id: "vk", label: "ВКонтакте", img: withBasePath("/assets/icons/apps/vk.png"), href: (u, t) => `https://vk.com/share.php?url=${enc(u)}&title=${enc(t)}` },
  { id: "ok", label: "Одноклассники", img: withBasePath("/assets/icons/apps/ok.png"), href: (u, t) => `https://connect.ok.ru/offer?url=${enc(u)}&title=${enc(t)}` },
  { id: "max", label: "МАКС", img: withBasePath("/assets/icons/apps/max.png"), copyOnly: true },
  { id: "tg", label: "Телеграм", img: withBasePath("/assets/icons/apps/tg.png"), href: (u, t) => `https://t.me/share/url?url=${enc(u)}&text=${enc(t)}` },
  { id: "mail", label: "На почту", img: withBasePath("/assets/icons/apps/mail.png"), href: (u, t) => `mailto:?subject=${enc(t)}&body=${enc(`${t}\n${u}`)}` },
  { id: "copy", label: "Копировать ссылку", img: withBasePath("/assets/icons/apps/link.png"), copyOnly: true },
];

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function ShareModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<ShareTarget | null>(null);
  /* Последняя открытая цель остаётся в окне, пока оно закрывается: если
     убрать подпись сразу вместе с target, карточка схлопывается по высоте
     прямо во время анимации закрытия — отсюда рывок. */
  const [shown, setShown] = useState<ShareTarget | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean; tile: string } | null>(null);

  useEffect(() => onOpenShareModal((t) => { setTarget(t); setShown(t); setNote(null); }), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (target && !dialog.open) dialog.showModal();
    if (!target && dialog.open) dialog.close();
  }, [target]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 3200);
    return () => clearTimeout(timer);
  }, [note]);

  const close = () => setTarget(null);

  async function pick(tile: Tile) {
    if (!target) return;
    if (tile.copyOnly) {
      const ok = await copy(target.url);
      setNote({
        ok,
        tile: tile.id,
        text: ok
          ? tile.id === "max"
            ? "Ссылка скопирована. Вставьте её в чат МАКС"
            : "Ссылка скопирована"
          : "Не получилось скопировать. Выделите ссылку вручную",
      });
      return;
    }
    const href = tile.href!(target.url, target.title);
    if (href.startsWith("mailto:")) location.href = href;
    else window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <dialog
      ref={dialogRef}
      className="share-modal"
      aria-label="Поделиться"
      onClose={() => setTarget(null)}
      onClick={(e) => {
        if (e.target === dialogRef.current) close();
      }}
    >
      <button className="share-modal__close" type="button" aria-label="Закрыть" onClick={close}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      <h3 className="share-modal__title">Поделиться</h3>
      {shown && <p className="share-modal__lead">{shown.title}</p>}

      <div className="share-modal__grid">
        {TILES.map((tile) => (
          <button
            className={`share-modal__tile${note?.ok && note.tile === tile.id ? " is-done" : ""}`}
            type="button"
            key={tile.id}
            onClick={() => pick(tile)}
          >
            <span className="share-modal__icon">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tile.img} alt="" width={48} height={48} loading="lazy" decoding="async" />
            </span>
            <span className="share-modal__label">
              {/* Подпись не меняется на «Скопировано»: об успехе говорит
                  плашка под окном, а подпись остаётся названием действия. */}
              {tile.label}
            </span>
          </button>
        ))}
      </div>

      <div className="share-modal__status" role="status" aria-live="polite">
        {note && (
          <p className={`share-modal__note${note.ok ? "" : " is-error"}`} key={note.text + note.tile}>
            {note.ok && (
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="10" cy="10" r="10" />
                <path d="m5.8 10.4 2.7 2.7 5.7-5.9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {note.text}
          </p>
        )}
      </div>
    </dialog>
  );
}
