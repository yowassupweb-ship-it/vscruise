"use client";

import { useEffect, useRef, useState } from "react";

import ConsentField from "@/components/ConsentTextModal/ConsentField";
import FormError from "@/components/ui/FormError";
import LeadEmailField from "@/components/ui/LeadEmailField";
import MaskedInput from "@/components/ui/MaskedInput";
import { FORM_ERRORS } from "@/lib/formMessages";
import { isLeadEmail } from "@/lib/leadEmail";
import { PHONE_MASK, formatPhone, isPhoneComplete } from "@/lib/phoneMask";
import { submitLead } from "@/lib/submitLead";
import { parseChildAges } from "@/lib/childAges";
import ChildAgesField from "./ChildAgesField";
import SelectField from "./SelectField";

type Errors = { name?: boolean; phone?: boolean; email?: boolean; consent?: boolean; childAges?: boolean };

/* Заявка на круиз уходит на /api/leads.
   Без cruiseId — общая заявка на подбор из выдачи (source задаёт место формы). */
export default function LeadForm({ cruiseId, cruise, cabins = [], accommodation = false, source = "cruise-page", doneText = "Заявка сохранена. Менеджер подтвердит размещение и окончательную стоимость." }: { cruiseId?: number; cruise?: string; cabins?: string[]; accommodation?: boolean; source?: string; doneText?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [cabin,setCabin]=useState("");
  const [phone, setPhone] = useState("");
  const [children, setChildren] = useState("0");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [shake, setShake] = useState(0);
  const sending = useRef(false);
  const categoryLabel = accommodation ? "Размещение" : "Категория каюты";

  useEffect(() => {
    function selectCategory(event: MouseEvent) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const name = event.target.closest<HTMLAnchorElement>('.cp-page a[data-cabin]')?.dataset.cabin;
      if (name && cabins.includes(name)) setCabin(name);
    }
    document.addEventListener("click", selectCategory);
    return () => document.removeEventListener("click", selectCategory);
  }, [cabins]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const form = e.currentTarget;
    const f = new FormData(form);
    const email = String(f.get("email") || "").trim();
    const childAges = parseChildAges(String(f.get("childAges") || ""));
    const next: Errors = { name: !String(f.get("name") || "").trim(), phone: !isPhoneComplete(phone), email: !isLeadEmail(email), consent: !consent, childAges: childAges === null };
    if (next.name || next.phone || next.email || next.consent || next.childAges) {
      /* Ошибки показываем после попытки отправки, фокус — на первое неверное поле. */
      setErrors(next);
      setShake((n) => n + 1);
      sending.current = false;
      const first = next.name ? "#lf-name" : next.phone ? "#lf-phone" : next.email ? '[name="email"]' : next.childAges ? '[name="childAges"]' : ".consent input";
      form.querySelector<HTMLInputElement>(first)?.focus();
      return;
    }
    setErrors({});
    setError("");
    setState("sending");
    try {
      await submitLead({
        kind: "cruise",
        source,
        consent: true,
        website: String(f.get("website") || ""),
        fields: {
          name: String(f.get("name") || ""),
          phone,
          email,
          cabin: String(f.get("cabin") || ""),
          adults: String(f.get("adults") || ""),
          children: String(f.get("children") || ""),
          childAges: childAges ?? "",
          comment: String(f.get("comment") || ""),
          cruiseId: cruiseId ? String(cruiseId) : "",
          cruise: cruise ?? "",
        },
      });
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отправить заявку");
      setState("idle");
    } finally {
      sending.current = false;
    }
  }

  if (state === "done") {
    return <p className="lead-form__ok" role="status">{doneText}</p>;
  }

  return (
    <form className="lead-form" noValidate onSubmit={onSubmit} aria-busy={state === "sending"} aria-describedby={error ? "lf-error" : undefined}>
      <input className="visually-hidden" tabIndex={-1} autoComplete="off" name="website" aria-hidden="true" />
      <div className="lead-contact-row">
        <div className="field">
          <label className="field__label" htmlFor="lf-name">
            Имя <span className="req">*</span>
          </label>
          <input id="lf-name" className="inp" name="name" autoComplete="name" aria-required="true" aria-invalid={errors.name || undefined} aria-describedby={errors.name ? "lf-name-err" : undefined}
            onChange={() => errors.name && setErrors((p) => ({ ...p, name: false }))} />
          {errors.name && <FormError><span id="lf-name-err">{FORM_ERRORS.name}</span></FormError>}
        </div>
        <div className="field">
          <label className="field__label" htmlFor="lf-phone">
            Телефон <span className="req">*</span>
          </label>
          <MaskedInput id="lf-phone" className="inp" name="phone" type="tel" autoComplete="tel" inputMode="tel" mask={PHONE_MASK} format={formatPhone} value={phone}
            aria-required="true" aria-invalid={errors.phone || undefined} aria-describedby={errors.phone ? "lf-phone-err" : undefined}
            onValueChange={(v) => { setPhone(v); if (errors.phone) setErrors((p) => ({ ...p, phone: false })); }} />
          {errors.phone && <FormError><span id="lf-phone-err">{FORM_ERRORS.phone}</span></FormError>}
        </div>
        <LeadEmailField error={errors.email} onChange={() => errors.email && setErrors((p) => ({ ...p, email: false }))} />
      </div>
      {cabins.length > 0 && (
        <div className="field">
          <label className="field__label" htmlFor="lf-cabin">
            {categoryLabel}
          </label>
          <SelectField id="lf-cabin" label={categoryLabel} name="cabin" value={cabin} onChange={setCabin} options={[{value:"",label:"Подберите мне"},...cabins.map(c=>({value:c,label:c}))]}/>
        </div>
      )}
      <div className="cat-row">
        <div className="field">
          <label className="field__label" htmlFor="lf-ad">
            Взрослых
          </label>
          <input id="lf-ad" className="inp" name="adults" type="number" min={1} max={20} defaultValue={2} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="lf-ch">
            Детей
          </label>
          <input id="lf-ch" className="inp" name="children" type="number" min={0} max={20} value={children} onChange={(e) => { setChildren(e.target.value); setErrors((p) => ({ ...p, childAges: false })); }} />
        </div>
      </div>
      {Number(children) > 0 && <ChildAgesField error={errors.childAges} onChange={() => errors.childAges && setErrors((p) => ({ ...p, childAges: false }))} />}
      <div className="field">
        <label className="field__label" htmlFor="lf-c">
          Комментарий
        </label>
        <textarea id="lf-c" className="inp" name="comment" rows={2} />
      </div>
      <ConsentField kind="callback" checked={consent} error={Boolean(errors.consent)} shakeSeed={shake}
        onChange={(v) => { setConsent(v); if (errors.consent) setErrors((p) => ({ ...p, consent: false })); }} />
      {error && (
        <FormError><span id="lf-error">{error}</span></FormError>
      )}
      <button className="btn btn-lg" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Отправляем…" : "Оставить заявку"}
      </button>
    </form>
  );
}
