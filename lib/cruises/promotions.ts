import { stripOuterQuotes } from "./quotes.mjs";

export type CruisePromotion = { id: number; title: string; conditions: string; until?: string };

const moscowCalendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" });
export const promotionDate = () => moscowCalendar.format();

export const isBlackFriday = (title: string) => /ч[её]рная[\s\p{Pd}]+пятница/iu.test(title);

export function promotionName(title: string) {
  const name = stripOuterQuotes(title.replace(/^Акция\s+(?=[«„“"‹])/iu, ""));
  return /^ч[её]рная\s+пятница$/iu.test(name) ? "Чёрная пятница" : name;
}

export function promotionGroupName(title: string) {
  const name = promotionName(title);
  return /^сезонн(?:ая скидка|ые скидки)$/iu.test(name) ? "Сезонные скидки" : name;
}

export function promotionPalette(title: string) {
  const name = promotionGroupName(title);
  if (isBlackFriday(name)) return "black-friday";
  const normalized = name.toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/[^\p{L}\p{N}]/gu, "");
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) hash = (Math.imul(hash, 37) + normalized.charCodeAt(i)) >>> 0;
  return hash % 5;
}

export function groupPromotions(offers: CruisePromotion[]) {
  const groups = new Map<string, CruisePromotion[]>();
  for (const offer of offers) {
    const name = promotionGroupName(offer.title);
    const variants = groups.get(name);
    if (variants) variants.push(offer);
    else groups.set(name, [offer]);
  }
  return groups;
}

