/* Тексты согласия на обработку персональных данных — единственное место, где они набраны. Из них собираются:
   — окно «Смотреть» у чекбокса согласия (components/ConsentTextModal/ConsentText.tsx), с данными, которые человек уже
     ввёл в форму;
   — письмо на pd@vs-travel.ru после отправки формы (lib/consentMail.ts), с данными из заявки.

   Юридическая часть — дословно из документов компании (docs/1…4 Форма. КОРП …docx, 2026-10): у каждой формы
   свои «цель обработки» и «перечень данных», остальное общее. Строка «Я, …» собирается из того, что человек
   действительно указал: пустые телефон и почта в ней не пишутся (ни прочерка, ни подписи без значения).

   Файл без зависимостей от сервера и браузера: его читают и клиентские формы, и серверное письмо. */

import { COMPANY } from "./site";

/** Какая форма: совпадает с видом заявки (LeadKind в lib/leads.ts). */
export type ConsentKind = "callback" | "question" | "custom" | "review";

export type ConsentData = { name?: string; phone?: string; email?: string };

/** Куда уходят письма о полученном согласии. Переопределяется переменной окружения PD_MAIL_TO. */
export const PD_MAIL_DEFAULT = "pd@vs-travel.ru";

/** Адрес для отзыва согласия (в тексте — ссылкой). */
export const WITHDRAW_EMAIL = "zayavka@vs-travel.ru";

type Spec = {
  /** Тема письма. */
  subject: string;
  /** Первая строка письма: что за форма. */
  intro: string;
  /** «Цель обработки персональных данных». */
  purpose: string;
  /** «Перечень персональных данных, на обработку которых дается согласие». */
  data: string;
  /** Что из контактов называется в строке «Я, …» (имя — всегда). */
  contacts: Array<"phone" | "email">;
};

const INTRO_TAIL = "Получено согласие на обработку персональных данных";

export const CONSENT: Record<ConsentKind, Spec> = {
  callback: {
    subject: "КОРП Согласие ПД заявка",
    intro: `Заявка с корпоративного сайта. ${INTRO_TAIL}`,
    purpose:
      "Осуществление необходимых мероприятий, связанных с деятельностью ООО ТФ «Вокруг света» по предоставлению туристских услуг, осуществление телефонной связи с клиентами, связи посредством электронных сообщений в целях информирования клиентов об услугах, осуществления бронирования услуг.",
    data: "Имя, фамилия, отчество, телефон, адрес электронной почты.",
    contacts: ["phone", "email"],
  },
  question: {
    subject: "КОРП Согласие ПД вопрос",
    intro: `Вопрос с корпоративного сайта. ${INTRO_TAIL}`,
    purpose: "Осуществление посредством телефонной связи или электронных сообщений связи клиентами для информирования клиентов об услугах.",
    data: "Имя, фамилия, отчество, телефон, адрес электронной почты.",
    contacts: ["phone", "email"],
  },
  custom: {
    subject: "КОРП Согласие ПД изменение маршрута",
    intro: `Изменение маршрута с корпоративного сайта. ${INTRO_TAIL}`,
    purpose:
      "Осуществление посредством телефонной связи или электронных сообщений связи клиентами для информирования клиентов об услугах, разработка индивидуальных маршрутов под запрос, направление предложений об услугах по индивидуальному запросу.",
    data: "Имя, фамилия, отчество, телефон, адрес электронной почты.",
    contacts: ["phone", "email"],
  },
  review: {
    subject: "КОРП Согласие ПД отзыв о туре",
    intro: `Отзыв о туре с корпоративного сайта. ${INTRO_TAIL}`,
    purpose:
      "Осуществление необходимых мероприятий, связанных с деятельностью ООО ТФ «Вокруг света» по контролю качества оказываемых услуг, предоставляемых на сайте corp.vs-travel.ru, ведения истории обращений, осуществление телефонной связи с клиентами в целях улучшения качества обслуживания.",
    data: "Имя, фамилия, отчество, телефон, наименование организации, в которой работает субъект персональных данных.",
    contacts: ["phone"],
  },
};

export const CONSENT_TITLE = "Письменное согласие на обработку персональных данных";

/** Подставляется на место имени, пока человек его не ввёл (окно «Смотреть» открыто до заполнения формы). */
export const NAME_BLANK = "________________";

/* Строка «Я, …»: имя, затем только заполненные телефон и почта. Хвост — дословно из документа. */
export function consentLead(kind: ConsentKind, data: ConsentData, blankName = false): string {
  const spec = CONSENT[kind];
  const parts = [data.name?.trim() || (blankName ? NAME_BLANK : "")];
  if (spec.contacts.includes("phone") && data.phone?.trim()) parts.push(`телефон: ${data.phone.trim()}`);
  if (spec.contacts.includes("email") && data.email?.trim()) parts.push(`e-mail: ${data.email.trim()}`);
  const who = parts.filter(Boolean).join(", ");
  return `Я, ${who}, ознакомившись с Политикой конфиденциальности оператора персональных данных, даю согласие на обработку персональных данных в соответствии с Федеральным законом «О персональных данных» от 27.07.2006 № 152-ФЗ (Согласие) в целях и объемах, указанных в данном Согласии.`;
}

export type ConsentSection = { title: string; lines: string[] };

/* Остальные разделы согласия — общие для всех форм, кроме цели и перечня данных. */
export function consentSections(kind: ConsentKind): ConsentSection[] {
  const spec = CONSENT[kind];
  return [
    {
      title: "Наименование оператора, получающего настоящее согласие, его адрес:",
      lines: [
        `${COMPANY.fullLegalName} (ООО ТФ «Вокруг света») ИНН ${COMPANY.inn}`,
        "Юр. адрес: 111024 г. Москва ул. Авиамоторная, д.12, помещение XIX, комн. 17",
        "Факт. адрес: 111024 г. Москва, ул. Авиамоторная, д.12, офис 818.",
      ],
    },
    { title: "Цель обработки персональных данных:", lines: [spec.purpose] },
    { title: "Перечень персональных данных, на обработку которых дается согласие:", lines: [spec.data] },
    {
      title: "Перечень действий с персональными данными, на совершение которых дается согласие:",
      lines: ["Сбор; запись; систематизация; хранение; уточнение (обновление, изменение); извлечение; использование; удаление; уничтожение."],
    },
    {
      title: "Общее описание способов обработки персональных данных:",
      lines: ["Автоматизированная обработка персональных данных - обработка персональных данных с помощью средств вычислительной техники."],
    },
    { title: "Срок, в течение которого действует настоящее согласие:", lines: ["В течение 10 лет с момента получения согласия."] },
    {
      title: "Способ отзыва настоящего согласия:",
      lines: [
        `Настоящее согласие может быть отозвано на основании письменного заявления субъекта персональных данных направленного по юридическому адресу оператора и/или по электронной почте ${WITHDRAW_EMAIL}.`,
      ],
    },
  ];
}

/** Дата согласия по Москве: «01.01.2026». Сервер живёт в UTC, поэтому пояс задан явно. */
export function consentDate(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  return (Number.isNaN(d.getTime()) ? new Date() : d).toLocaleDateString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/* Письмо о полученном согласии: первая строка (какая форма), ФИО, дата согласия и полный текст согласия с данными. */
export function consentLetter(kind: ConsentKind, data: ConsentData, consentAt?: string | null) {
  const spec = CONSENT[kind];
  const date = consentDate(consentAt);
  const name = data.name?.trim() || "";
  const sections = consentSections(kind);

  const head = [spec.intro, `ФИО: ${name}`, `дата согласия: ${date}`];
  const body = [CONSENT_TITLE, "", consentLead(kind, data), ...sections.flatMap((s) => ["", s.title, ...s.lines])];
  const text = [...head, "", ...body].join("\n");

  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html =
    `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#222">` +
    `<p style="margin:0 0 4px">${esc(spec.intro)}</p>` +
    `<p style="margin:0">ФИО: ${esc(name)}</p>` +
    `<p style="margin:0 0 16px">дата согласия: ${esc(date)}</p>` +
    `<h3 style="margin:0 0 8px;font-size:16px">${esc(CONSENT_TITLE)}</h3>` +
    `<p style="margin:0 0 12px">${esc(consentLead(kind, data))}</p>` +
    sections
      .map((s) => `<p style="margin:0 0 12px"><b>${esc(s.title)}</b><br>${s.lines.map(esc).join("<br>")}</p>`)
      .join("") +
    `</div>`;

  return { subject: spec.subject, text, html };
}
