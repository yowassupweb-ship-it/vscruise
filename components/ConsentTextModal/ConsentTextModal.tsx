"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { CONSENT_TITLE, type ConsentKind } from "@/lib/consent";
import ConsentText, { type ConsentData } from "./ConsentText";

/* Полный текст согласия на обработку персональных данных — модалкой, а
   не раскладушкой под чекбоксом (CallbackModal.tsx, TourCustomForm.tsx):
   раскладушка раздвигала форму и сдвигала кнопку «Отправить» вниз при
   каждом открытии, модалка ложится поверх, не трогая раскладку формы
   под собой. Свой независимый <dialog> в каждом месте вызова (не общий
   на весь сайт через CustomEvent, как у CallbackModal/AskQuestionModal)
   — открывается ПОВЕРХ уже открытой формы, у обеих демонстраций нет
   общего состояния, которое имело бы смысл выносить наверх.

   Сам текст — ConsentText.tsx; data — то, что человек уже ввёл в форму,
   оно подставляется в строку «Я, …». */
export default function ConsentTextModal({
  kind,
  open,
  onClose,
  data,
}: {
  kind: ConsentKind;
  open: boolean;
  onClose: () => void;
  data?: ConsentData;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, mounted]);

  /* В body, а не по месту: стоя внутри другого диалога с прокруткой, он
     заставлял браузер прокручивать страницу под ним при открытии. */
  if (!mounted) return null;
  return createPortal(
    <dialog ref={dialogRef} className="consent-modal" aria-label="Согласие на обработку персональных данных"
      onClose={(e) => {
        /* React пускает синтетический close вверх по дереву: когда текст
           согласия стоит внутри другого диалога (форма отзыва), тот иначе
           закрывался бы вместе с ним. */
        e.stopPropagation();
        onClose();
      }}
    >
      <button className="consent-modal__close" type="button" aria-label="Закрыть" onClick={onClose}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <h3 className="consent-modal__title">{CONSENT_TITLE}</h3>
      <div className="consent-modal__text">
        <ConsentText kind={kind} data={data} />
      </div>
    </dialog>,
    document.body
  );
}
