import type { ProgramBlock } from "./program";

/* Типы деталей круиза для страницы /kruiz/[id]: программа с портами, фото городов и экскурсиями,
   каюты с описаниями, фото и удобствами, теплоход (описание, характеристики, палубы, фото), включено в цену,
   скидки и спецпредложения, документы. Используются карточкой круиза и локальным снимком API ЛаВояж. */

/* ---------- Типы для страницы ---------- */

export type Excursion = {
  id: number;
  name: string;
  kind: string;
  text: string[];
  length: string | null;
  priceAdult: number;
  priceChild: number;
  included: boolean;
  start: string | null;
  end: string | null;
};

export type Port = {
  place: string;
  /** Календарная дата стоянки (YYYY-MM-DD), если API отдаёт её без времени. */
  date?: string;
  arrival: string | null;
  departure: string | null;
  timeHidden: boolean;
  program: ProgramBlock[];
  photos: string[];
  excursions: Excursion[];
};

export type CabinCategory = {
  id: string;
  name: string;
  hotel: boolean;
  text: string[];
  price: number;
  oldPrice: number | null;
  discount: number;
  services: string[];
  /** Иконка удобства по его названию (как в services), если есть. */
  serviceIcons: Record<string, string>;
  photos: string[];
  /** Свободные каюты этой категории: номер и палуба. */
  freeCabins: { name: string; deck: string }[];
  /** Переданы статусы для категории, свободных кают и мест нет. */
  soldOut: boolean;
};

export type CruiseDiscount = {
  name: string;
  amount: number;
  start?: string;
  end?: string;
  text: string[];
  surcharge: boolean;
};

export type ShipInfo = {
  name: string;
  stars: number;
  text: string[];
  length: number | null;
  width: number | null;
  passengers: number | null;
  decks: string[];
  photos: { url: string; caption: string }[];
  video: string | null;
  operator: string;
  /** Описание по разделам: вступление (title null), затем «Размещение», «Питание» и т. д. */
  sections: { title: string | null; text: string[] }[];
  /** Тип судна («Судно на воздушной подушке (дневное)», «Ледокол»). */
  type: string;
  /** Капитан, круиз-директор, шеф ресторана (с фото, если есть). */
  crew: { role: string; name: string; photo: string | null }[];
};

export type Offer = { title: string; text: string[] };

/** Пункт «включено / оплачивается отдельно»: главная строка, подробности (подпункты, скрытая таблица сборов) и ссылка на PDF. */
export type TermItem = { text: string; details: string[]; link: string | null };

export type CruiseDetails = {
  shipCover?: string;
  ports: Port[];
  include: TermItem[];
  additional: TermItem[];
  cabins: CabinCategory[];
  dues: { port?: number; service?: number; fuel?: number } | null;
  ship: ShipInfo | null;
  gallery: string[];
  offers: Offer[];
  discounts: CruiseDiscount[];
  docs: { pdf?: string; doc?: string; map?: string };
  capacity: { total: number; free: number } | null;
  childAge: string | null;
  /** Название программы («Байкальская экспедиция»), если у круиза оно есть. */
  title: string | null;
  nights: number | null;
  /** Описание круиза, строка под маршрутом («Русскоязычный сервис на борту») и «Важно» (визы, документы). */
  description: string[];
  routeNote: string | null;
  important: string[];
  /** Схема палуб: SVG круиза или судна и картинка PNG судна. */
  deckScheme: { svg: string | null; image: string | null } | null;
  /** Пояснение под заголовком кают, если источник не передаёт их описания и фото. */
  cabinsNote?: string | null;
};

/* ---------- Очистка текста ---------- */

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", quot: '"', laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…", lt: "<", gt: ">", apos: "'", bull: "•", middot: "·", deg: "°", sup2: "²", sup3: "³", euro: "€", asymp: "≈", times: "×", plusmn: "±", minus: "−", le: "≤", ge: "≥", ne: "≠", rarr: "→", larr: "←", copy: "©", reg: "®", trade: "™", frac12: "½", frac14: "¼", frac34: "¾", ensp: " ", emsp: " ", thinsp: " ", shy: "", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bdquo: "„", sect: "§", para: "¶" };
const decode = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);

/** HTML из API -> абзацы обычного текста. Чужую разметку на страницу не пускаем. */
export function paragraphs(html: string | null | undefined): string[] {
  /* Часть текстов в API экранирована дважды («&amp;bull;»): декодируем, пока что-то меняется (не больше трёх раз). */
  let src = (html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d|\/tr)[^>]*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "");
  for (let i = 0; i < 3; i++) { const next = decode(src); if (next === src) break; src = next; }
  return src
    .replace(/\s*•\s*/g, (m, off: number, all: string) => (off === 0 || all[off - 1] === "\n" ? "• " : "\n• "))
    .replace(/[ \t\u00a0]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Одной строкой (подписи, названия). */
export const plain = (html: string | null | undefined) => paragraphs(html).join(" ");
