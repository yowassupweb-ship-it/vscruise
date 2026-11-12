"use client";

import { useEffect, useRef, useState } from "react";

import { onOpenCallbackModal, type CallbackModalContext } from "@/lib/callbackModal";
import ConsentField from "@/components/ConsentTextModal/ConsentField";
import FormError from "@/components/ui/FormError";
import { FORM_ERRORS } from "@/lib/formMessages";
import MaskedInput from "@/components/ui/MaskedInput";
import { PHONE_MASK, formatPhone, isPhoneComplete } from "@/lib/phoneMask";
import { submitLead } from "@/lib/submitLead";

/* Модалка заявки — одна на весь сайт, открывается по CustomEvent
   (lib/callbackModal.ts) из кнопок «Отправить заявку»/«Отправить
   приглашение» (Hero.tsx, Legal.tsx, TourDetail.tsx). Тот же нативный
   <dialog>, что и у модалки отзыва (Reviews.tsx) — Esc и фокус-ловушка
   из коробки. Клик по фону НЕ закрывает (решение владельца — форму
   легко закрыть случайно, задев подложку) — закрывает только крестик.

   Заявка уходит на /api/leads (lib/submitLead.ts): сервер кладёт её в
   базу и отправляет письмо. «Заявка принята» показываем только когда
   сервер ответил успехом — при отказе остаётся форма с текстом ошибки.

   Если модалка открыта со страницы тура, к заявке цепляется гео —
   маршрут тура, чтобы менеджер знал, о каком туре речь, не отправляя
   человека переспрашивать. Плашка съёмная (крестик) — на случай, если
   человек на самом деле спрашивает про что-то другое, а не про тур, с
   которого ушёл.

   Валидация — своя, а не браузерная: required без noValidate даёт
   разномастные системные подсказки в каждом браузере, не в стиле
   формы. Пустое обязательное поле подсвечивается красным и один раз
   встряхивается (shakeSeed в key — форсирует переигрывание CSS-
   анимации на конкретном поле, не трогая соседние, уже заполненные). */

type FieldErrors = { name?: boolean; phone?: boolean; email?: boolean; consent?: boolean };

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/* Дата — свободный текст, а не <input type="date">: выбирать в
   нативном календаре дольше, чем напечатать дату руками (тем более на
   телефоне — колесо прокрутки по месяцам к нужному дню), а это самое
   важное поле формы. Автоформат при вводе — только цифры, точки
   расставляются сами после 2 и 4 знака ("12" → "12.12" → "12.12.2026"),
   без строгой валидации календарной корректности: цель — красивый ввод,
   а не запрет ввести 31 февраля. */
function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join(".");
}

/* Маска "дд.мм.гггг" — символы подсказки заменяются по мере ввода
   (после "12" видно "12.мм.гггг"), а не пропадают целиком после первого
   же символа, как у обычного placeholder (тот виден только на пустом
   поле). Технически — не настоящий ввод внутрь маски (это отдельная
   задача с управлением позицией курсора при вставке в середину
   непустого значения), а призрачный слой позади прозрачного текста уже
   введённого: date.length у уже отформатированной строки (см.
   formatDateInput выше) всегда совпадает по позиции с DATE_MASK
   посимвольно (цифра-цифра-точка-цифра-цифра-точка-цифра×4) — поэтому
   достаточно просто взять хвост маски с этой длины. */
const DATE_MASK = "дд.мм.гггг";

export default function CallbackModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [tour, setTour] = useState<CallbackModalContext>(null);
  const [tourAttached, setTourAttached] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [shakeSeed, setShakeSeed] = useState(0);
  const [date, setDate] = useState("");
  const [phoneValue, setPhoneValue] = useState("");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    return onOpenCallbackModal((context) => {
      setTour(context);
      setTourAttached(Boolean(context));
      setSubmitted(false);
      setSendError("");
      setErrors({});
      setDate("");
      setPhoneValue("");
      setConsent(false);
      setOpen(true);
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  /* showModal() сам по себе не всегда держит фон неподвижным — на части
     браузеров страница за диалогом всё ещё прокручивается колесом/
     свайпом. Блокируем явно, восстанавливаем прежнее значение (а не
     жёстко "" ) на закрытии — на случай, если body уже был чем-то ещё
     ограничен. */
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const close = () => setOpen(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const date = String(data.get("date") || "").trim();
    const count = String(data.get("count") || "").trim();
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();

    const nextErrors: FieldErrors = { name: !name, phone: !isPhoneComplete(phone), email: Boolean(email) && !emailOk(email), consent: !consent };
    if (nextErrors.name || nextErrors.phone || nextErrors.email || nextErrors.consent) {
      setErrors(nextErrors);
      setShakeSeed((s) => s + 1);
      return;
    }

    setSending(true);
    setSendError("");
    try {
      await submitLead({
        kind: "callback",
        source: tourAttached && tour ? "tour" : "modal",
        fields: {
          date,
          count,
          where: String(data.get("where") || "").trim(),
          name,
          phone,
          email,
          comment: String(data.get("comment") || ""),
        },
        tour: tourAttached && tour ? { id: tour.tourId, title: tour.tourTitle } : null,
        consent: true,
        website: String(data.get("website") || ""),
      });
      setSubmitted(true);
    } catch (err) {
      setSendError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
    <dialog ref={dialogRef} className="cbm" aria-label="Заявка" onClose={close}>
      <button className="cbm__close" type="button" aria-label="Закрыть" onClick={close}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {submitted ? (
        <div className="cbm__done">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cbm__done-icon" src="/assets/icons/success.png" alt="" width={120} height={120} />
          <h3 className="cbm__done-title">Заявка принята</h3>
          <p className="cbm__done-text">
            {tour && tourAttached
              ? <>Спасибо! Заявка по туру «{tour.tourTitle}» передана менеджеру — свяжемся с вами в ближайшее время.</>
              : "Спасибо! Заявка передана менеджеру — свяжемся с вами в ближайшее время."}
          </p>
          <button className="btn cbm__done-btn" type="button" onClick={close}>
            Готово
          </button>
        </div>
      ) : (
        <>
          <div className="cbm__head">
            <h3 className="cbm__title">Отправить заявку</h3>
          </div>

          <div className="cbm__body">
            {tour && tourAttached && (
              <div className="cbm__attachment">
                <span className="cbm__attachment-text">
                  <b>Маршрут:</b> {tour.tourTitle}
                </span>
                <button
                  className="cbm__attachment-remove"
                  type="button"
                  aria-label="Открепить тур от заявки"
                  onClick={() => setTourAttached(false)}
                >
                  ×
                </button>
              </div>
            )}

            <form className="cbm__form" onSubmit={handleSubmit} noValidate>
              {!(tour && tourAttached) && (
                <label className="cbm__field cbm__field--wide">
                  <span>Куда</span>
                  <input name="where" type="text" autoComplete="off" />
                </label>
              )}
              <label className="cbm__field">
                <span>Дата путешествия</span>
                <span className="cbm__date-mask">
                  <input
                    name="date"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={date}
                    onChange={(e) => setDate(formatDateInput(e.target.value))}
                  />
                  <span className="cbm__date-mask__ghost" aria-hidden="true">
                    <span className="cbm__date-mask__typed">{date}</span>
                    <span className="cbm__date-mask__hint">{DATE_MASK.slice(date.length)}</span>
                  </span>
                </span>
              </label>
              <label className="cbm__field">
                <span>Количество туристов</span>
                <input name="count" type="number" min={1} placeholder="Например, 15" />
              </label>
              <label
                className={`cbm__field${errors.name ? " cbm__field--error" : ""}`}
                key={errors.name ? `name-err-${shakeSeed}` : "name-ok"}
              >
                <span>
                  Имя <span className="cbm__field-required">*</span>
                </span>
                <input
                  name="name"
                  type="text"
                  autoComplete="name"
                  onChange={() => errors.name && setErrors((prev) => ({ ...prev, name: false }))}
                />
                {errors.name && <FormError>{FORM_ERRORS.name}</FormError>}
              </label>
              <label
                className={`cbm__field${errors.phone ? " cbm__field--error" : ""}`}
                key={errors.phone ? `phone-err-${shakeSeed}` : "phone-ok"}
              >
                <span>
                  Телефон <span className="cbm__field-required">*</span>
                </span>
                <MaskedInput
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  mask={PHONE_MASK}
                  format={formatPhone}
                  value={phoneValue}
                  onValueChange={(v) => {
                    setPhoneValue(v);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: false }));
                  }}
                />
                {errors.phone && <FormError>{FORM_ERRORS.phone}</FormError>}
              </label>
              <label
                className={`cbm__field cbm__field--wide${errors.email ? " cbm__field--error" : ""}`}
                key={errors.email ? `email-err-${shakeSeed}` : "email-ok"}
              >
                <span>Почта</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={errors.email || undefined}
                  onChange={() => errors.email && setErrors((prev) => ({ ...prev, email: false }))}
                />
                {errors.email && <FormError>{FORM_ERRORS.email}</FormError>}
              </label>
              <label className="cbm__field cbm__field--wide">
                <span>
                  Пожелания
                </span>
                <textarea name="comment" rows={2} placeholder="Например: лучше звонить до 12:00" />
              </label>

              <ConsentField
                kind="callback"
                checked={consent}
                onChange={(v) => {
                  setConsent(v);
                  if (errors.consent) setErrors((prev) => ({ ...prev, consent: false }));
                }}
                error={Boolean(errors.consent)}
                shakeSeed={shakeSeed}
              />

              <input
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
              />
              {sendError && (
                <FormError className="cbm__send-error">{sendError}</FormError>
              )}

              <button className="btn cbm__submit" type="submit" disabled={sending}>
                {sending ? "Отправляем…" : "Отправить"}
              </button>
            </form>
          </div>
        </>
      )}
    </dialog>

    </>
  );
}
