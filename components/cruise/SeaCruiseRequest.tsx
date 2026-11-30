"use client";

import { useRef, useState } from "react";

import ConsentField from "@/components/ConsentTextModal/ConsentField";
import FormError from "@/components/ui/FormError";
import LeadEmailField from "@/components/ui/LeadEmailField";
import MaskedInput from "@/components/ui/MaskedInput";
import { FORM_ERRORS } from "@/lib/formMessages";
import { isLeadEmail } from "@/lib/leadEmail";
import { PHONE_MASK, formatPhone, isPhoneComplete } from "@/lib/phoneMask";
import { submitLead } from "@/lib/submitLead";

type Errors = { name?: boolean; phone?: boolean; email?: boolean; consent?: boolean };

/* Подбор морского круиза: онлайн-бронирования нет, менеджер подбирает вариант вручную.
   Форма по стандарту сайта: подпись над полем, ошибки после попытки отправки, фокус на первом неверном поле. */
export default function SeaCruiseRequest() {
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [shake, setShake] = useState(0);
  const busy = useRef(false);

  if (done) {
    return (
      <div className="sea-request__success" role="status">
        <h2>Запрос сохранён</h2>
        <p>Параметры путешествия приняты. Бронирование и стоимость требуют отдельного подтверждения.</p>
        <button type="button" className="btn btn-outline" onClick={() => setDone(false)}>Ещё один запрос</button>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy.current) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const email = String(f.get("email") || "").trim();
    const next: Errors = { name: !String(f.get("name") || "").trim(), phone: !isPhoneComplete(phone), email: !isLeadEmail(email), consent: !consent };
    if (next.name || next.phone || next.email || next.consent) {
      setErrors(next);
      setShake((n) => n + 1);
      const first = next.name ? "#sea-name" : next.phone ? "#sea-phone" : next.email ? '[name="email"]' : ".consent input";
      form.querySelector<HTMLInputElement>(first)?.focus();
      return;
    }
    busy.current = true;
    setSending(true);
    setError("");
    try {
      await submitLead({
        kind: "custom",
        source: "sea-cruise-selection",
        consent: true,
        website: String(f.get("website") || ""),
        fields: {
          name: String(f.get("name") || "").trim(),
          phone,
          email,
          where: String(f.get("where") || ""),
          date: String(f.get("date") || ""),
          count: String(f.get("count") || ""),
          comment: ["Морской круиз", f.get("budget") ? `Бюджет: ${f.get("budget")}` : "", String(f.get("comment") || "")].filter(Boolean).join("\n"),
        },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить запрос. Попробуйте ещё раз.");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <form className="sea-request" id="sea-request" noValidate aria-label="Подбор морского круиза" aria-busy={sending} onSubmit={onSubmit}>
      <h2>Параметры путешествия</h2>
      <input className="visually-hidden" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div className="field">
        <label className="field__label" htmlFor="sea-where">Куда хотите отправиться</label>
        <input id="sea-where" className="inp" name="where" placeholder="Регион, страна или порт" autoComplete="off" />
      </div>
      <div className="sea-request__row">
        <div className="field">
          <label className="field__label" htmlFor="sea-date">Когда</label>
          <input id="sea-date" className="inp" name="date" placeholder="Месяц или удобные даты" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="sea-count">Сколько человек</label>
          <input id="sea-count" className="inp" name="count" placeholder="Взрослые и дети" />
        </div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="sea-budget">Бюджет на путешествие</label>
        <input id="sea-budget" className="inp" name="budget" placeholder="Укажите сумму и валюту, если определились" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="sea-comment">Пожелания</label>
        <textarea id="sea-comment" className="inp" name="comment" rows={3} placeholder="Лайнер, каюта, длительность или ссылка на выбранный круиз" />
      </div>

      <div className="lead-contact-row">
        <div className="field">
          <label className="field__label" htmlFor="sea-name">Имя <span className="req">*</span></label>
          <input id="sea-name" className="inp" name="name" autoComplete="name" aria-required="true"
            aria-invalid={errors.name || undefined} aria-describedby={errors.name ? "sea-name-err" : undefined}
            onChange={() => errors.name && setErrors((p) => ({ ...p, name: false }))} />
          {errors.name && <FormError><span id="sea-name-err">{FORM_ERRORS.name}</span></FormError>}
        </div>
        <div className="field">
          <label className="field__label" htmlFor="sea-phone">Телефон <span className="req">*</span></label>
          <MaskedInput id="sea-phone" className="inp" name="phone" type="tel" autoComplete="tel" inputMode="tel"
            mask={PHONE_MASK} format={formatPhone} value={phone} aria-required="true"
            aria-invalid={errors.phone || undefined} aria-describedby={errors.phone ? "sea-phone-err" : undefined}
            onValueChange={(v) => { setPhone(v); if (errors.phone) setErrors((p) => ({ ...p, phone: false })); }} />
          {errors.phone && <FormError><span id="sea-phone-err">{FORM_ERRORS.phone}</span></FormError>}
        </div>
        <LeadEmailField error={errors.email} onChange={() => errors.email && setErrors((p) => ({ ...p, email: false }))} />
      </div>

      <ConsentField kind="custom" checked={consent} error={Boolean(errors.consent)} shakeSeed={shake}
        onChange={(v) => { setConsent(v); if (errors.consent) setErrors((p) => ({ ...p, consent: false })); }} />

      {error && <FormError>{error}</FormError>}
      <button className="btn btn-lg" type="submit" disabled={sending} aria-busy={sending}>
        {sending ? "Сохраняем запрос…" : "Отправить запрос на подбор"}
      </button>
      <p className="sea-request__note">Запрос на подбор не является бронированием.</p>
    </form>
  );
}
