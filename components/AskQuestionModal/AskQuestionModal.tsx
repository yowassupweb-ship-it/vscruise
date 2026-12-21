"use client";

import { useEffect, useRef, useState } from "react";

import ConsentField from "@/components/ConsentTextModal/ConsentField";
import FormError from "@/components/ui/FormError";
import MaskedInput from "@/components/ui/MaskedInput";
import { FORM_ERRORS } from "@/lib/formMessages";
import { onOpenAskQuestionModal } from "@/lib/askQuestion";
import { PHONE_MASK, formatPhone, isPhoneComplete } from "@/lib/phoneMask";
import { submitLead } from "@/lib/submitLead";
import { withBasePath } from "@/lib/basePath";

/* Модалка «Задать вопрос» — рядом с блоком «Ответы на вопросы» (Faq.tsx): часто у человека вопрос свой, которого
   нет в списке, и до него нет смысла тащить всю форму заявки (CallbackModal) с датой поездки и числом туристов.

   Каркас и стили — те же, что у модалки заявки (классы .cbm*, CallbackModal.css): одна ширина, шапка, поля,
   согласие и кнопка стоят одинаково во всех формах сайта. Телефон и почта — два отдельных поля: нужен хотя бы
   один способ связи, а в тексте согласия (lib/consent.ts) пишется только то, что человек указал.

   Вопрос уходит на /api/leads (lib/submitLead.ts), как и остальные формы. */

type FieldErrors = { name?: boolean; question?: boolean; contact?: boolean; phone?: boolean; email?: boolean; consent?: boolean };

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function AskQuestionModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [shakeSeed, setShakeSeed] = useState(0);
  const [phoneValue, setPhoneValue] = useState("");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    return onOpenAskQuestionModal(() => {
      setSubmitted(false);
      setSendError("");
      setErrors({});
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

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const close = () => setOpen(false);

  const clear = (key: keyof FieldErrors) => errors[key] && setErrors((prev) => ({ ...prev, [key]: false, ...(key === "phone" || key === "email" ? { contact: false } : {}) }));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const question = String(data.get("question") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();

    /* Нужен хотя бы один способ связи; заполненный — должен быть верным (недописанный телефон не принимаем). */
    const phoneTyped = phone.replace(/\D/g, "").length > 1;
    const next: FieldErrors = {
      name: !name,
      question: !question,
      contact: !phoneTyped && !email,
      phone: phoneTyped && !isPhoneComplete(phone),
      email: Boolean(email) && !emailOk(email),
      consent: !consent,
    };
    if (Object.values(next).some(Boolean)) {
      /* Ошибки снимаем и ставим снова в следующем кадре — иначе повторная встряска не сыграет. Саму форму не
         пересоздаём: введённое в других полях при этом пропало бы. */
      setErrors({});
      setShakeSeed((s) => s + 1);
      requestAnimationFrame(() => setErrors(next));
      return;
    }

    setSending(true);
    setSendError("");
    try {
      await submitLead({
        kind: "question",
        source: "faq",
        fields: { name, question, phone: phoneTyped ? phone : "", email },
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
    <dialog ref={dialogRef} className="cbm" aria-label="Задать вопрос" onClose={close}>
      <button className="cbm__close" type="button" aria-label="Закрыть" onClick={close}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {submitted ? (
        <div className="cbm__done">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cbm__done-icon" src={withBasePath("/assets/icons/success.png")} alt="" width={120} height={120} />
          <h3 className="cbm__done-title">Вопрос отправлен</h3>
          <p className="cbm__done-text">Спасибо! Ответим в ближайшее время тем способом, который вы указали.</p>
          <button className="btn cbm__done-btn" type="button" onClick={close}>
            Готово
          </button>
        </div>
      ) : (
        <>
          <div className="cbm__head">
            <h3 className="cbm__title">Задать вопрос</h3>
            <p className="cbm__lead">Задайте вопрос менеджеру отдела организованных групп</p>
          </div>

          <div className="cbm__body">
            <form className="cbm__form" onSubmit={handleSubmit} noValidate>
              <label className={`cbm__field cbm__field--wide${errors.name ? " cbm__field--error" : ""}`} key={errors.name ? `name-err-${shakeSeed}` : "name-ok"}>
                <span>
                  Имя <span className="cbm__field-required">*</span>
                </span>
                <input name="name" type="text" autoComplete="name" aria-required="true" aria-invalid={errors.name || undefined} onChange={() => clear("name")} />
                {errors.name && <FormError>{FORM_ERRORS.name}</FormError>}
              </label>

              <label className={`cbm__field cbm__field--wide${errors.question ? " cbm__field--error" : ""}`} key={errors.question ? `q-err-${shakeSeed}` : "q-ok"}>
                <span>
                  Вопрос <span className="cbm__field-required">*</span>
                </span>
                <textarea name="question" rows={3} aria-required="true" aria-invalid={errors.question || undefined} onChange={() => clear("question")} />
                {errors.question && <FormError>{FORM_ERRORS.question}</FormError>}
              </label>

              <label className={`cbm__field${errors.phone || errors.contact ? " cbm__field--error" : ""}`} key={errors.phone || errors.contact ? `phone-err-${shakeSeed}` : "phone-ok"}>
                <span>Телефон</span>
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
                    clear("phone");
                  }}
                />
                {errors.phone && <FormError>{FORM_ERRORS.phone}</FormError>}
              </label>
              <label className={`cbm__field${errors.email || errors.contact ? " cbm__field--error" : ""}`} key={errors.email || errors.contact ? `email-err-${shakeSeed}` : "email-ok"}>
                <span>Почта</span>
                <input name="email" type="email" autoComplete="email" aria-invalid={errors.email || undefined} onChange={() => clear("email")} />
                {errors.email && <FormError>{FORM_ERRORS.email}</FormError>}
              </label>
              <p className={`cbm__hint cbm__field--wide${errors.contact ? " cbm__hint--error" : ""}`}>{errors.contact ? FORM_ERRORS.contact : "Укажите телефон или почту: нужен хотя бы один способ связи."}</p>

              <ConsentField
                kind="question"
                checked={consent}
                onChange={(v) => {
                  setConsent(v);
                  if (errors.consent) setErrors((prev) => ({ ...prev, consent: false }));
                }}
                error={Boolean(errors.consent)}
                shakeSeed={shakeSeed}
                thing="вопрос"
              />

              <input
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
              />
              {sendError && <FormError className="cbm__send-error">{sendError}</FormError>}

              <button className="btn cbm__submit" type="submit" disabled={sending}>
                {sending ? "Отправляем…" : "Отправить"}
              </button>
            </form>
          </div>
        </>
      )}
    </dialog>
  );
}
