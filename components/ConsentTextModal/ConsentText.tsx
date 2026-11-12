import { Fragment } from "react";

import { WITHDRAW_EMAIL, consentDate, consentLead, consentSections, type ConsentData, type ConsentKind } from "@/lib/consent";
import { POLICY_URL } from "@/lib/site";

/* Текст «Письменного согласия на обработку персональных данных» — показывает ConsentTextModal из всех форм сайта.
   Сам текст набран в lib/consent.ts (оттуда же собирается письмо на pd@vs-travel.ru): у каждой формы свои цель
   и перечень данных. В строку «Я, …» подставляются данные, которые человек уже ввёл в форму; что не введено —
   в строке не пишется. */

export type { ConsentData };

/* Что человек успел ввести: читаем форму, из которой нажали «Смотреть», а не заводим для этого отдельное
   состояние в каждой форме. */
export function readConsentData(from: Element | null): ConsentData {
  const form = from?.closest("form");
  if (!form) return {};
  const data = new FormData(form);
  const pick = (key: string) => String(data.get(key) || "").trim();
  return { name: pick("name"), phone: pick("phone"), email: pick("email") };
}

/* «Политикой конфиденциальности» и адрес для отзыва — ссылками; остальное — как набрано. */
function linked(text: string) {
  return text.split(WITHDRAW_EMAIL).map((part, i, all) => (
    <Fragment key={i}>
      {part}
      {i < all.length - 1 && <a href={`mailto:${WITHDRAW_EMAIL}`}>{WITHDRAW_EMAIL}</a>}
    </Fragment>
  ));
}

export default function ConsentText({ kind, data }: { kind: ConsentKind; data?: ConsentData }) {
  const lead = consentLead(kind, data || {}, true);
  const [before, after] = lead.split("Политикой конфиденциальности");

  return (
    <div className="consent-text">
      <p>
        {before}
        <a href={POLICY_URL} target="_blank" rel="noopener">
          Политикой конфиденциальности
        </a>
        {after}
      </p>

      {consentSections(kind).map((s) => (
        <section className="consent-text__part" key={s.title}>
          <h4 className="consent-text__h">{s.title}</h4>
          {s.lines.map((line) => (
            <p key={line}>{linked(line)}</p>
          ))}
        </section>
      ))}

      <p className="consent-text__date">Дата согласия: {consentDate()}</p>
    </div>
  );
}
