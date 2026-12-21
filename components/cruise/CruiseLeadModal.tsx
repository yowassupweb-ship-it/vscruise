"use client";

import { useEffect, useRef, useState } from "react";

import ConsentField from "@/components/ConsentTextModal/ConsentField";
import FormError from "@/components/ui/FormError";
import LeadEmailField from "@/components/ui/LeadEmailField";
import MaskedInput from "@/components/ui/MaskedInput";
import { onOpenCruiseLead, type CruiseLeadContext } from "@/lib/cruiseLead";
import { daysText, dateRange, plural } from "@/lib/cruises/format";
import { FORM_ERRORS } from "@/lib/formMessages";
import { isLeadEmail } from "@/lib/leadEmail";
import { PHONE_MASK, formatPhone, isPhoneComplete } from "@/lib/phoneMask";
import { submitLead } from "@/lib/submitLead";
import { withBasePath } from "@/lib/basePath";
import { parseChildAges } from "@/lib/childAges";
import ChildAgesField from "./ChildAgesField";
import SelectField from "./SelectField";
import Stars from "./Stars";
import "./cruise-lead.css";

/* Модалка заявки на круиз. Тот же нативный <dialog> и те же поля, что у общей заявки (CallbackModal: Esc и фокус-ловушка из
   коробки, фон не закрывает окно). Сверху — карточка «что выбрано»: чем глубже точка входа (lib/cruiseLead.ts), тем
   подробнее карточка и тем меньше человеку заполнять. Всё выбранное уходит в заявку отдельными полями. */

type Errors = { name?: boolean; phone?: boolean; email?: boolean; consent?: boolean; childAges?: boolean };

const TITLES: Record<CruiseLeadContext["level"], string> = {
  card: "Заявка на круиз",
  cruise: "Заявка на круиз",
  category: "Заявка на каюту",
  cabin: "Заявка на каюту",
  waitlist: "Лист ожидания",
};

const clampCount = (v: string, min: number) => Math.min(20, Math.max(min, Math.floor(Number(v)) || min));

export default function CruiseLeadModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const doneTitleRef = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [ctx, setCtx] = useState<CruiseLeadContext | null>(null);
  const [category, setCategory] = useState("");
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [shake, setShake] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(
    () =>
      onOpenCruiseLead((next) => {
        setCtx(next);
        setCategory(next.category?.name ?? "");
        setAdults("2");
        setChildren("0");
        setErrors({});
        setSendError("");
        setDone(false);
        setOpen(true);
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (done) doneTitleRef.current?.focus();
  }, [done]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const close = () => setOpen(false);
  if (!ctx) return <dialog ref={dialogRef} className="cbm" aria-label="Заявка на круиз" onClose={close} />;

  const vessel = ctx.sea ? "Лайнер" : "Теплоход";
  /* Цена за человека: выбранной категории (из карточки или из списка), иначе цена круиза «от». */
  const picked = ctx.category ?? ctx.categories?.find((c) => c.name === category);
  const waitlist = ctx.level === "waitlist";
  const perPerson = waitlist ? 0 : picked?.price || 0;
  const nAdults = clampCount(adults, 1);
  const nChildren = clampCount(children, 0);
  const cruiseName = `${ctx.route}, ${dateRange(ctx.start, ctx.days)}${ctx.ship ? `, ${vessel.toLowerCase()} «${ctx.ship.name}»` : ""}`;
  const categoryLabel = ctx.categories?.some((c) => c.hotel) || ctx.category?.hotel ? "Размещение" : "Категория каюты";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || !ctx) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const email = String(f.get("email") || "").trim();
    const childAges = parseChildAges(String(f.get("childAges") || ""));
    const next: Errors = { name: !String(f.get("name") || "").trim(), phone: !isPhoneComplete(phone), email: !isLeadEmail(email), consent: !consent, childAges: childAges === null };
    if (next.name || next.phone || next.email || next.consent || next.childAges) {
      setErrors(next);
      setShake((n) => n + 1);
      if (!next.name && !next.phone) {
        if (next.email) form.querySelector<HTMLInputElement>('[name="email"]')?.focus();
        else if (next.childAges) form.querySelector<HTMLInputElement>('[name="childAges"]')?.focus();
      }
      return;
    }
    setErrors({});
    setSendError("");
    setSending(true);
    try {
      await submitLead({
        kind: "cruise",
        source: `cruise-modal-${ctx.level}`,
        consent: true,
        website: String(f.get("website") || ""),
        fields: {
          name: String(f.get("name") || ""),
          phone,
          email,
          cruiseId: String(ctx.cruiseId),
          cruise: cruiseName,
          cabin: picked?.name ?? "",
          cabinNumber: ctx.cabin?.number ?? "",
          deck: ctx.cabin?.deck ?? "",
          adults: String(nAdults),
          children: String(nChildren),
          childAges: childAges ?? "",
          comment: String(f.get("comment") || ""),
        },
      });
      setDone(true);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Не удалось отправить заявку");
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="cbm" aria-labelledby="clm-title" onClose={close}>
      <button className="cbm__close" type="button" aria-label="Закрыть" onClick={close}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {done ? (
        <div className="cbm__done">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cbm__done-icon" src={withBasePath("/assets/icons/success.png")} alt="" width={120} height={120} />
          <h3 id="clm-title" className="cbm__done-title" ref={doneTitleRef} tabIndex={-1}>{waitlist ? "Заявка в листе ожидания" : "Заявка успешно отправлена."}</h3>
          <p className="cbm__done-text">
            {waitlist ? "Сохранили ваши контакты и выбранную категорию каюты." : "С вами свяжется менеджер фирмы для подтверждения брони или предложит вам альтернативный вариант"}
          </p>
          <button className="btn cbm__done-btn" type="button" onClick={close}>
            Готово
          </button>
        </div>
      ) : (
        <>
          <div className="cbm__head">
            <h3 className="cbm__title" id="clm-title">
              {ctx.level === "cabin" && ctx.cabin ? `Заявка на каюту №${ctx.cabin.number}` : TITLES[ctx.level]}
            </h3>
            {waitlist && <p className="cbm__lead">Оставьте контакты, чтобы менеджер мог сообщить, если каюта освободится.</p>}
          </div>

          <div className="cbm__body">
            {/* Что выбрано: строк тем больше, чем глубже точка входа. */}
            <div className="clm__summary">
              {ctx.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="clm__photo" src={ctx.photo && ctx.photo.startsWith("/") ? withBasePath(ctx.photo) : ctx.photo} alt="" width={96} height={72} loading="lazy" decoding="async" />
              )}
              <div className="clm__info">
                <b className="clm__route">{ctx.title}</b>
                {ctx.title !== ctx.route && <span className="clm__muted">{ctx.route}</span>}
                <span>
                  {dateRange(ctx.start, ctx.days)} · {daysText(ctx.days)}
                </span>
                {ctx.ship && (
                  <span>
                    {vessel} «{ctx.ship.name}»{ctx.ship.stars ? <Stars n={ctx.ship.stars} /> : null}
                  </span>
                )}
                {ctx.category && (
                  <span className="clm__pick">
                    {categoryLabel}: <b>{ctx.category.name}</b>
                  </span>
                )}
                {ctx.cabin && (
                  <span className="clm__pick">
                    Каюта <b>№{ctx.cabin.number}</b>
                    {ctx.cabin.deck ? `, ${ctx.cabin.deck.toLowerCase()}` : ""}
                  </span>
                )}
              </div>
              {!waitlist && <div className="clm__price">
                {perPerson > 0 ? (
                  <>
                    <b>{perPerson.toLocaleString("ru-RU")} ₽</b>
                    <small>за человека</small>
                    <span className="clm__total">
                      ≈ {(perPerson * nAdults).toLocaleString("ru-RU")} ₽ за {nAdults} {plural(nAdults, "взрослого", "взрослых", "взрослых")}
                    </span>
                  </>
                ) : (
                  <>
                    <small>от</small>
                    <b>{ctx.price.toLocaleString("ru-RU")} ₽</b>
                    <small>за человека</small>
                  </>
                )}
              </div>}
            </div>

            <form className="cbm__form" onSubmit={onSubmit} noValidate>
              <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="visually-hidden" />

              {ctx.level === "cruise" && (ctx.categories?.length ?? 0) > 0 && (
                <div className="cbm__field cbm__field--wide">
                  <label htmlFor="clm-cat">{categoryLabel}</label>
                  <SelectField
                    id="clm-cat"
                    label={categoryLabel}
                    name="cabin"
                    value={category}
                    onChange={setCategory}
                    options={[
                      { value: "", label: "Подберите мне" },
                      ...ctx.categories!.map((c) => ({ value: c.name, label: c.price ? `${c.name} — ${c.price.toLocaleString("ru-RU")} ₽/чел.` : c.name })),
                    ]}
                  />
                </div>
              )}

              <label className="cbm__field">
                <span>Взрослых</span>
                <input name="adults" type="number" min={1} max={20} inputMode="numeric" value={adults} onChange={(e) => setAdults(e.target.value)} />
              </label>
              <label className="cbm__field">
                <span>Детей</span>
                <input name="children" type="number" min={0} max={20} inputMode="numeric" value={children} onChange={(e) => { setChildren(e.target.value); setErrors((p) => ({ ...p, childAges: false })); }} />
              </label>
              {nChildren > 0 && <ChildAgesField modal error={errors.childAges} onChange={() => errors.childAges && setErrors((p) => ({ ...p, childAges: false }))} />}

              <label className={`cbm__field${errors.name ? " cbm__field--error" : ""}`} key={errors.name ? `n${shake}` : "n"}>
                <span>
                  Имя <span className="cbm__field-required">*</span>
                </span>
                <input name="name" type="text" autoComplete="name" onChange={() => errors.name && setErrors((p) => ({ ...p, name: false }))} />
                {errors.name && <FormError>{FORM_ERRORS.name}</FormError>}
              </label>
              <label className={`cbm__field${errors.phone ? " cbm__field--error" : ""}`} key={errors.phone ? `p${shake}` : "p"}>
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
                  value={phone}
                  onValueChange={(v) => {
                    setPhone(v);
                    if (errors.phone) setErrors((p) => ({ ...p, phone: false }));
                  }}
                />
                {errors.phone && <FormError>{FORM_ERRORS.phone}</FormError>}
              </label>
              <LeadEmailField modal error={errors.email} onChange={() => errors.email && setErrors((p) => ({ ...p, email: false }))} />
              <label className="cbm__field cbm__field--wide">
                <span>Комментарий</span>
                <textarea
                  name="comment"
                  rows={2}
                  placeholder="Пожелания по размещению, удобное время для звонка"
                />
              </label>

              <ConsentField
                kind="callback"
                checked={consent}
                error={Boolean(errors.consent)}
                shakeSeed={shake}
                onChange={(v) => {
                  setConsent(v);
                  if (errors.consent) setErrors((p) => ({ ...p, consent: false }));
                }}
              />

              {sendError && <FormError className="cbm__send-error">{sendError}</FormError>}
              {perPerson > 0 && nChildren > 0 && <p className="clm__note">Детский тариф и итоговую сумму менеджер уточнит при звонке.</p>}

              <button className="btn cbm__submit" type="submit" disabled={sending}>
                {sending ? "Отправляем…" : waitlist ? "Записаться в лист ожидания" : "Отправить заявку"}
              </button>
            </form>
          </div>
        </>
      )}
    </dialog>
  );
}
