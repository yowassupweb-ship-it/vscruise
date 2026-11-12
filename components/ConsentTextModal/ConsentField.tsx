"use client";

import { useState } from "react";

import FormError from "@/components/ui/FormError";
import { FORM_ERRORS, type ConsentThing } from "@/lib/formMessages";
import type { ConsentKind } from "@/lib/consent";
import { readConsentData, type ConsentData } from "./ConsentText";
import ConsentTextModal from "./ConsentTextModal";
import "./ConsentField.css";

/* Согласие на обработку персональных данных — флажок, ссылка «Смотреть»
   (открывает полный текст с подставленными данными формы) и подсказка об
   ошибке. Один компонент на все формы сайта: заявка, «Задать вопрос»,
   подбор маршрута, отзыв.

   Состояние флажка хранит форма (ей нужно знать его при отправке), здесь
   только вид и открытие текста. shakeSeed — счётчик попыток отправки: от
   него зависит key строки, и анимация ошибки играет на каждой попытке, а
   не только на первой. thing — что отправляет человек («заявку»,
   «вопрос», «отзыв»): подставляется в подсказку. suffix — дополнение к
   подписи (у отзыва — про публикацию). */

export default function ConsentField({
  kind,
  checked,
  onChange,
  error,
  shakeSeed,
  thing = "заявку",
  suffix = "",
}: {
  /* Какая форма: от неё зависит текст согласия (цель обработки, перечень данных). */
  kind: ConsentKind;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error: boolean;
  shakeSeed: number;
  thing?: ConsentThing;
  suffix?: string;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ConsentData>({});

  return (
    <div className="consent">
      <div className={`consent__row${error ? " consent__row--error" : ""}`} key={error ? `err-${shakeSeed}` : "ok"}>
        <label className="ctl consent__check">
          <input
            type="checkbox"
            name="consent"
            checked={checked}
            aria-required="true"
            aria-invalid={error || undefined}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span className="box" aria-hidden="true" />
          <span>
            Даю согласие на обработку персональных данных{suffix} <span className="req">*</span>
          </span>
        </label>
        <button
          className="consent__toggle"
          type="button"
          onClick={(e) => {
            setData(readConsentData(e.currentTarget));
            setOpen(true);
          }}
        >
          Смотреть
        </button>
      </div>
      {error && <FormError>{FORM_ERRORS.consent(thing)}</FormError>}
      <ConsentTextModal kind={kind} open={open} onClose={() => setOpen(false)} data={data} />
    </div>
  );
}
