/* Мелкое форматирование для выдачи: числа, цены, даты, склонения. */

export const plural = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many;
};

export const rub = (n: number) => `${Math.round(n).toLocaleString("ru-RU")} ₽`;
export const rubPerPerson = (n: number) => `${rub(n)}/чел.`;

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

/** '2027-05-01' → '1 мая 2027' (UTC-безопасно: дата без часового пояса). */
export function dateRu(iso: string, withYear = true): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

export const dateShort = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
export const monthName = (m: number) => MONTHS_NOM[m - 1];

/** «3 звезды», «5 звёзд»: класс судна словами, без глифов. */
export const starsText = (n: number) => `${n} ${plural(n, "звезда", "звезды", "звёзд")}`;

export const daysText = (n: number) => `${n} ${plural(n, "день", "дня", "дней")}`;
/** Keep the year explicit, including journeys crossing a year boundary. */
export function dateRange(start: string, days: number): string {
  const end = endDate(start, days);
  if (start === end) return dateRu(start);
  if (start.slice(0,7) === end.slice(0,7)) return `${Number(start.slice(8,10))}–${dateRu(end)}`;
  return `${dateRu(start, start.slice(0,4) !== end.slice(0,4))} — ${dateRu(end)}`;
}
export const cabinsText = (n: number) =>
  n <= 0 ? "Мест нет" : `${plural(n,"Осталась","Осталось","Осталось")} ${n} ${plural(n, "каюта", "каюты", "кают")}`;

/** Дата окончания: начало + (days − 1) дней. */
export function endDate(startIso: string, days: number): string {
  const [y, m, d] = startIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days - 1)).toISOString().slice(0, 10);
}
