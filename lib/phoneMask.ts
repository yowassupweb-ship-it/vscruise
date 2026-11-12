/* Маска телефона «+7 (900) 123-45-67». Номер форматируется по мере ввода:
   скобки, пробел и дефисы расставляются сами. Ведущую 7 или 8 (и «+7»)
   считаем кодом страны и отбрасываем — вставка «8 900 123-45-67» и
   автозаполнение браузера дают тот же результат. Пока нет ни одной цифры
   номера, значение пустое (в поле виден только шаблон). */

export const PHONE_MASK = "+7 (000) 000-00-00";

/* Цифр в номере без кода страны. */
const NATIONAL_LEN = 10;

export function formatPhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("7") || digits.startsWith("8")) digits = digits.slice(1);
  digits = digits.slice(0, NATIONAL_LEN);
  if (!digits) return "";
  let out = `+7 (${digits.slice(0, 3)}`;
  if (digits.length > 3) out += `) ${digits.slice(3, 6)}`;
  if (digits.length > 6) out += `-${digits.slice(6, 8)}`;
  if (digits.length > 8) out += `-${digits.slice(8, 10)}`;
  return out;
}

/* Номер набран целиком (10 цифр после +7). */
export const isPhoneComplete = (value: string): boolean => value.replace(/\D/g, "").length === NATIONAL_LEN + 1;
