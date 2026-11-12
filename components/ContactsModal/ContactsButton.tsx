"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { COMPANY, CONTACTS } from "@/lib/site";

/* Кнопка «Контакты» рядом с «Отправить заявку» (Hero.tsx) — открывает тот
   же адрес/почту/телефоны, что и блок «Контакты» в подвале главной
   (Legal.tsx, .about__col), только в модалке поверх баннера, а не
   пролистыванием в самый низ страницы. Полностью самодостаточный
   компонент (кнопка + <dialog> внутри одного файла, своё состояние) —
   в отличие от CallbackModal он не общий на весь сайт и не открывается
   из нескольких разных мест, поэтому выносить open в CustomEvent незачем.

   Строки — иконка-кружок + текст, а не голый список <p>, как раньше:
   адрес/почта/телефоны разного типа, кружки с пиктограммами дают глазу
   зацепку при беглом сканировании, тот же приём, что у карточки тура
   (.tour__iconbtn) и у кнопок хедера. Почта и телефоны — настоящие
   ссылки (mailto:/tel:), у телефонов вдобавок подпись отдела/менеджера
   из CONTACTS.phones[].note — этого не было в Legal.tsx, там для трёх
   голых номеров подряд подписи было бы тесно. */

const IcoPin = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="9.5" r="2.4" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IcoMail = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M4.5 7 12 13l7.5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IcoPhone = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M8.4 4.5 10.7 9l-2 2c.8 1.9 2.4 3.5 4.3 4.3l2-2 4.5 2.3v3a1.5 1.5 0 0 1-1.6 1.5C10.7 19.7 4.3 13.3 3.9 6.1A1.5 1.5 0 0 1 5.4 4.5Z"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default function ContactsButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>

      <dialog
        ref={dialogRef}
        className="contacts-modal"
        aria-label="Контакты"
        onClose={() => setOpen(false)}
      >
        <button
          className="contacts-modal__close"
          type="button"
          aria-label="Закрыть"
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>

        <div className="contacts-modal__head">
          <h3 className="contacts-modal__title">Контакты</h3>
          <p className="contacts-modal__lead">{COMPANY.tagline}</p>
        </div>

        <div className="contacts-modal__body">
          <div className="contacts-modal__row">
            <span className="contacts-modal__icon" aria-hidden="true">
              <IcoPin />
            </span>
            <span className="contacts-modal__row-text">
              <span className="contacts-modal__row-main">{CONTACTS.address}</span>
              <span className="contacts-modal__row-sub">{CONTACTS.addressNote}</span>
            </span>
          </div>

          <a className="contacts-modal__row contacts-modal__row--link" href={`mailto:${CONTACTS.email}`}>
            <span className="contacts-modal__icon" aria-hidden="true">
              <IcoMail />
            </span>
            <span className="contacts-modal__row-text">
              <span className="contacts-modal__row-main">{CONTACTS.email}</span>
            </span>
          </a>

          {CONTACTS.phones.map((phone) => (
            <a className="contacts-modal__row contacts-modal__row--link" href={phone.href} key={phone.href}>
              <span className="contacts-modal__icon" aria-hidden="true">
                <IcoPhone />
              </span>
              <span className="contacts-modal__row-text">
                <span className="contacts-modal__row-main">{phone.label}</span>
                {phone.note && <span className="contacts-modal__row-sub">{phone.note}</span>}
              </span>
            </a>
          ))}

          {/* Реквизиты — справочная информация, не «как связаться»: отдельный
              приглушённый блок под строками контактов, тот же набор, что в
              «Документах» на главной (Legal.tsx), без файлов/страховки/ЭДО —
              тут это лишний вес для карточки, которая открывается с одного
              клика поверх любой страницы. */}
          <div className="contacts-modal__legal">
            <p className="contacts-modal__legal-name">{COMPANY.legalName}</p>
            <p>
              ИНН {COMPANY.inn} · ОГРН {COMPANY.ogrn}
            </p>
            <p>
              <a href="https://reestr.russiatourism.ru/" target="_blank" rel="noopener noreferrer">
                {COMPANY.rto}
              </a>
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
