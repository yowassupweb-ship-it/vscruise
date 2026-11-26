/* Заявка на круиз из модалки (components/cruise/CruiseLeadModal.tsx). Одна модалка на весь сайт, глубина — по месту,
   откуда её открыли: чем глубже точка входа, тем больше уже выбрано и подставлено в заявку.

     card     — карточка в выдаче: круиз (маршрут, даты, судно, цена «от»), взрослые и дети;
     cruise   — кнопка на странице круиза: плюс выбор категории каюты из списка;
     category — «Уточнить наличие» у категории: категория и цена за человека, примерная сумма;
     cabin    — номер свободной каюты: плюс номер и палуба.

   Общая заявка без круиза (уровень 1) — прежняя модалка обратного звонка (lib/callbackModal.ts).
   Открывается через CustomEvent, как остальные окна (components/LazyModals.tsx подгружает код окна при первом открытии). */

export type CruiseLeadLevel = "card" | "cruise" | "category" | "cabin";

export type CruiseLeadCategory = { name: string; price: number; hotel?: boolean };

export type CruiseLeadContext = {
  level: CruiseLeadLevel;
  cruiseId: number;
  /* Название программы, если есть, иначе маршрут. */
  title: string;
  route: string;
  start: string;
  days: number;
  ship?: { name: string; stars?: number };
  sea?: boolean;
  /* Цена «от» за человека. */
  price: number;
  photo?: string;
  /* Категории кают для выбора (уровень cruise). */
  categories?: CruiseLeadCategory[];
  category?: CruiseLeadCategory;
  cabin?: { number: string; deck: string };
};

export const CRUISE_LEAD_EVENT = "open-cruise-lead-modal";

export function openCruiseLead(context: CruiseLeadContext) {
  window.dispatchEvent(new CustomEvent<CruiseLeadContext>(CRUISE_LEAD_EVENT, { detail: context }));
}

export function onOpenCruiseLead(handler: (context: CruiseLeadContext) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<CruiseLeadContext>).detail);
  window.addEventListener(CRUISE_LEAD_EVENT, listener);
  return () => window.removeEventListener(CRUISE_LEAD_EVENT, listener);
}
