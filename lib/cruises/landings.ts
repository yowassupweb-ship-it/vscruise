import { genitiveCity, riverPhrase, slugify } from "./slug";
import type { Filters } from "./filters";
import type { Dict } from "./server";

/* Посадочные — стратегия корпсайта: каждое направление (река, город отправления,
   теплоход, тип) — отдельная страница на чистом адресе. Пресет фильтров лежит в
   самой посадочной, query на странице — только уточнения, а canonical чистый.
   Посадочная индексируется, если в ней не меньше MIN_INDEXABLE заездов
   (меньше — noindex и нет в sitemap): так в индекс не попадает пустота. */

export const MIN_INDEXABLE = 5;

export type Landing = {
  path: string;
  kind: "all" | "static" | "river" | "city" | "ship";
  h1: string;
  title: string;
  description: string;
  /** Короткая подпись для ссылок (футер, плитки). */
  label: string;
  preset: Partial<Filters>;
  utility?: boolean;
};

export const CATALOG: Landing = {
  path: "/kruizy",
  kind: "all",
  h1: "Речные круизы: расписание и цены",
  title: "Речные круизы по России: расписание и цены",
  description:
    "Каталог речных круизов на теплоходах: Волга, Кама, Енисей, Лена, Дон, Нева. Расписание, цены, свободные каюты. Подбор и бронирование — «Вокруг света».",
  label: "Все круизы",
  preset: {},
};

export const ALL_CRUISES: Landing = {
  path: "/kruizy/vse",
  kind: "static",
  h1: "Речные и морские круизы",
  title: "Речные и морские круизы: расписание и цены",
  description: "Подберите круиз на речном теплоходе или морском лайнере.",
  label: "Речные и морские круизы",
  preset: { sea: null },
  utility: true,
};

const WEEKEND: Landing = {
  path: "/kruizy/vyhodnogo-dnya",
  kind: "static",
  h1: "Круизы выходного дня",
  title: "Круизы выходного дня на теплоходе: 2–4 дня",
  description: "Короткие речные круизы на выходные: от 2 до 4 дней. Расписание, цены и свободные каюты.",
  label: "Круизы выходного дня",
  preset: { daysMin: 2, daysMax: 4 },
};
const LONG: Landing = {
  path: "/kruizy/dlitelnye",
  kind: "static",
  h1: "Длительные речные круизы от 10 дней",
  title: "Длительные речные круизы от 10 дней",
  description: "Большие речные путешествия от 10 дней: Москва — Санкт-Петербург, Астрахань, Урал, Сибирь.",
  label: "Круизы от 10 дней",
  preset: { daysMin: 10 },
};
export const SEA: Landing = {
  path: "/morskie-kruizy",
  kind: "static",
  h1: "Морские круизы: расписание и цены",
  title: "Морские круизы: расписание и цены",
  description:
    "Морские круизы на лайнерах: Средиземное море, Турция, Азия и другие направления. Даты отправления, маршруты, цены от и бронирование в «Вокруг света».",
  label: "Морские круизы",
  preset: { sea: true },
};

export const STATIC_LANDINGS: Landing[] = [CATALOG, SEA, WEEKEND, LONG];

export function dataLandings(dict: Dict): Landing[] {
  const rivers: Landing[] = dict.rivers.map((r) => {
    const phrase = riverPhrase(r.name);
    const byWord = phrase.startsWith("по ");
    return {
      path: `/kruizy/${slugify(r.name)}`,
      kind: "river",
      h1: byWord ? `Круизы ${phrase}` : `Круизы: ${r.name}`,
      title: byWord ? `Речные круизы ${phrase}: расписание и цены` : `Речные круизы: ${r.name} — расписание и цены`,
      description: `Круизы на теплоходе ${byWord ? phrase : `— ${r.name}`}: даты отправления, маршруты, цены от и свободные каюты. Бронирование в «Вокруг света».`,
      label: byWord ? `Круизы ${phrase}` : r.name,
      preset: { river: [r.id] },
    };
  });
  const cities: Landing[] = dict.cities.map((c) => {
    const g = genitiveCity(c.name);
    return {
      path: `/kruizy/iz-${slugify(g)}`,
      kind: "city",
      h1: `Круизы из ${g}`,
      title: `Речные круизы из ${g}: расписание и цены`,
      description: `Речные круизы с отправлением из ${g}: ближайшие даты, маршруты, теплоходы, цены и свободные каюты.`,
      label: `Из ${g}`,
      preset: { city: [c.id] },
    };
  });
  /* Одинаковые адреса (редкие совпадения названий) оставляем первому. */
  const seen = new Set([...STATIC_LANDINGS.map((landing) => landing.path), ALL_CRUISES.path]);
  return [...rivers, ...cities].filter((l) => (seen.has(l.path) ? false : (seen.add(l.path), true)));
}

const SEA_GEOGRAPHY = [
  { kind: "river", name: "Средиземное море", slug: "sredizemnoe-more", phrase: "по Средиземному морю" },
  { kind: "river", name: "Эгейское море", slug: "egeyskoe-more", phrase: "по Эгейскому морю" },
  { kind: "river", name: "Красное море", slug: "krasnoe-more", phrase: "по Красному морю" },
  { kind: "city", name: "Анталья", slug: "iz-antali", phrase: "из Антальи" },
  { kind: "city", name: "Шарм-Эль-Шейх", slug: "iz-sharm-el-sheyha", phrase: "из Шарм-эль-Шейха" },
] as const;

export function seaLandings(dict: Dict): Landing[] {
  return SEA_GEOGRAPHY.flatMap(({ kind, name, slug, phrase }) => {
    const id = (kind === "river" ? dict.rivers : dict.cities).find((geo) => geo.name.toLocaleLowerCase("ru") === name.toLocaleLowerCase("ru"))?.id;
    if (id == null) return [];
    const h1 = `Морские круизы ${phrase}`;
    return [{
      path: `${SEA.path}/${slug}`,
      kind,
      h1,
      title: `${h1}: расписание и цены`,
      description: `Расписание морских круизов ${phrase}. Маршруты лайнеров, порты отправления, даты и стоимость круизов.`,
      label: `Круизы ${phrase}`,
      preset: kind === "river" ? { sea: true, river: [id] } : { sea: true, city: [id] },
    }];
  });
}

export const allLandings = (dict: Dict) => [...STATIC_LANDINGS, ...dataLandings(dict), ...seaLandings(dict)];

export function findLanding(dict: Dict, segment?: string): Landing | undefined {
  const path = segment ? `/kruizy/${segment}` : "/kruizy";
  return [...STATIC_LANDINGS, ...dataLandings(dict)].find((l) => l.path === path);
}

/** Слаг теплохода: имя + id, чтобы одноимённые не склеились. */
export const shipSlug = (s: { id: number; name: string }) => `${slugify(s.name) || "teplohod"}-${s.id}`;
export const shipPath = (s: { id: number; name: string }) => `/teplohod/${shipSlug(s)}`;
export const cruisePath = (id: number) => `/kruiz/${id}`;
