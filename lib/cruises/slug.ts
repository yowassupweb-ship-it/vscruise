/* Транслитерация для чистых адресов посадочных: «Нижний Новгород» → nizhniy-novgorod. */
const MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => MAP[c] ?? "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const FEM_SOFT = new Set(["Казань", "Астрахань", "Пермь", "Тверь", "Кронштадт".slice(0, 0), "Вятка".slice(0, 0)]);

/** «из Москвы», «из Нижнего Новгорода» — родительный падеж города отправления. */
export function genitiveCity(name: string): string {
  if (name === "Санкт-Петербург") return "Санкт-Петербурга";
  if (name === "Ростов-на-Дону") return "Ростова-на-Дону";
  return name
    .split(" ")
    .map((w, i, all) => {
      const last = i === all.length - 1 || /^[А-ЯЁ]/.test(w);
      if (!last && i !== 0) return w;
      if (w.endsWith("ий")) return `${w.slice(0, -2)}его`;
      if (w.endsWith("ый")) return `${w.slice(0, -2)}ого`;
      if (w.includes("-")) return w;
      if (w.endsWith("ь")) return FEM_SOFT.has(w) ? `${w.slice(0, -1)}и` : `${w.slice(0, -1)}я`;
      if (w.endsWith("а")) return `${w.slice(0, -1)}ы`;
      if (w.endsWith("я")) return `${w.slice(0, -1)}и`;
      if (/[ыиео]$/.test(w)) return w;
      return `${w}а`;
    })
    .join(" ");
}

const WATER_PHRASES: Record<string, string> = {
  "Ладожское озеро": "по Ладожскому озеру",
  "Онежское озеро": "по Онежскому озеру",
  "Канал имени Москвы": "по каналу имени Москвы",
  "Волго-Донской канал": "по Волго-Донскому каналу",
  "Волго-Балтийский водный путь": "по Волго-Балтийскому водному пути",
  "Беломорско-Балтийский канал": "по Беломорско-Балтийскому каналу",
  "Белая": "по Белой",
  "Москва": "по Москве-реке",
};

/** Дательный падеж для заголовков и ссылок. Неоднозначные составные названия остаются без склонения. */
export function riverPhrase(name: string): string {
  if (WATER_PHRASES[name]) return WATER_PHRASES[name];
  if (/\s/.test(name)) return name;
  if (name.endsWith("а")) return `по ${name.slice(0, -1)}е`;
  if (name.endsWith("я")) return `по ${name.slice(0, -1)}е`;
  if (name.endsWith("й")) return `по ${name.slice(0, -1)}ю`;
  if (name.endsWith("ь")) return `по ${name.slice(0, -1)}и`;
  if (/[ыиео]$/.test(name)) return name;
  return `по ${name}у`;
}
