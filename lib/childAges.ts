export const CHILD_AGES_ERROR = "Укажите возраст от 0 до 17 лет. Если детей несколько, перечислите возраст через запятую.";

export function parseChildAges(value: string): string | null {
  if (!value.trim()) return "";
  const ages = value.trim().split(/\s*,\s*/u);
  if (ages.length > 20 || ages.some((age) => !/^\d{1,2}$/u.test(age) || Number(age) > 17)) return null;
  return ages.map(Number).join(", ");
}
