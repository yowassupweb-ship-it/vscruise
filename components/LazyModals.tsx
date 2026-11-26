"use client";

import { Fragment, useEffect, useRef, useState, type ComponentType } from "react";

/* Окна «Заявка», «Поделиться», «Задать вопрос» нужны редко, а весят ~20 КБ gzip (форма, маска телефона, согласие)
   и раньше грузились и гидрировались на каждой странице. Здесь только слушатель их событий: на первом открытии подгружаем
   код окна, монтируем его и повторяем событие, чтобы окно открылось с теми же данными. Дальше окно слушает события само. */
const MODALS = {
  callback: { event: "open-callback-modal", load: () => import("@/components/CallbackModal/CallbackModal") },
  share: { event: "open-share-modal", load: () => import("@/components/ShareModal/ShareModal") },
  ask: { event: "open-ask-question-modal", load: () => import("@/components/AskQuestionModal/AskQuestionModal") },
  /* Заявка на круиз с выбранным круизом, категорией или каютой (lib/cruiseLead.ts). */
  cruiseLead: { event: "open-cruise-lead-modal", load: () => import("@/components/cruise/CruiseLeadModal") },
} as const;
type Key = keyof typeof MODALS;
const KEYS = Object.keys(MODALS) as Key[];

/* Повтор события после монтирования окна: эффект соседа справа выполняется после эффектов окна, подписка уже есть. */
function Replay({ event, detail, done }: { event: string; detail: unknown; done: () => void }) {
  /* Один раз на монтирование: Replay живёт до done(), повторные рендеры не должны слать событие снова. */
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(event, { detail }));
    done();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function LazyModals() {
  const [loaded, setLoaded] = useState<Partial<Record<Key, ComponentType>>>({});
  const [pending, setPending] = useState<Partial<Record<Key, { detail: unknown }>>>({});
  const requested = useRef(new Set<Key>());

  useEffect(() => {
    const offs = KEYS.map((key) => {
      const { event, load } = MODALS[key];
      const listener = (e: Event) => {
        if (requested.current.has(key)) return;
        requested.current.add(key);
        const detail = (e as CustomEvent).detail;
        load().then((mod) => {
          setLoaded((prev) => ({ ...prev, [key]: mod.default }));
          setPending((prev) => ({ ...prev, [key]: { detail } }));
        }, () => requested.current.delete(key));
      };
      window.addEventListener(event, listener);
      return () => window.removeEventListener(event, listener);
    });
    return () => offs.forEach((off) => off());
  }, []);

  return (
    <>
      {KEYS.map((key) => {
        const Modal = loaded[key];
        if (!Modal) return null;
        const wait = pending[key];
        return (
          <Fragment key={key}>
            <Modal />
            {wait && <Replay event={MODALS[key].event} detail={wait.detail} done={() => setPending((prev) => ({ ...prev, [key]: undefined }))} />}
          </Fragment>
        );
      })}
    </>
  );
}
