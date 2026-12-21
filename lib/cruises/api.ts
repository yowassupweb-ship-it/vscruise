import { parsePortProgram, type ProgramBlock } from "./program";

/* Живые данные круиза из Infoflot API для страницы /kruiz/[id]: программа с портами, фото городов и экскурсиями,
   каюты с описаниями, фото и удобствами, теплоход (описание, характеристики, палубы, фото), включено в цену,
   скидки и спецпредложения, документы. Только на сервере: ключ INFOFLOT_KEY не попадает в браузер.
   Каждый вызов кэшируется (круиз и каюты 10 минут, теплоход час). Не ответил API - страница строится из каталога. */

import { cleanTitle } from "@/lib/lightspeed/catalog.mjs";

const BASE = "https://restapi.infoflot.com";

/* Кэш живых данных заезда (каюты, цены, программа) короткий: 2 минуты. Свободные каюты быстро расходятся, а менеджер
   подтверждает наличие вручную; судно (редко меняется) кэшируется на час, см. fetchCruiseDetails. */
async function call<T>(path: string, revalidate = 120): Promise<T | null> {
  const key = process.env.INFOFLOT_KEY;
  if (!key) return null;
  /* Один повтор, но только если первая попытка упала быстро (сброс соединения, 5xx, 429): тогда страница не остаётся без
     программы и кают из-за случайного сбоя. Если API молчал до таймаута, второй раз ждать пользователя не заставляем. */
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(`${BASE}${path}`, { headers: { "x-api-key": key }, next: { revalidate }, signal: AbortSignal.timeout(10_000) });
      if (res.ok) return (await res.json()) as T;
      if (res.status < 500 && res.status !== 429) return null;
    } catch {
      /* сеть или таймаут: решаем ниже по времени */
    }
    if (Date.now() - started > 3_000) return null;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
}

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
  /** Иконка удобства из Infoflot по его названию (как в services), если есть. */
  serviceIcons: Record<string, string>;
  photos: string[];
  /** Свободные каюты этой категории: номер и палуба (статус каюты 0 в /cruises/{id}/cabins). */
  freeCabins: { name: string; deck: string }[];
  /** Infoflot передал статусы для категории, свободных кают и мест нет. */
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
  /** Тип судна из Infoflot («Судно на воздушной подушке (дневное)», «Ледокол»). */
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
    .replace(/[ \t ]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Одной строкой (подписи, названия). */
export const plain = (html: string | null | undefined) => paragraphs(html).join(" ");

const photoUrl = (p: unknown): string | null => (typeof p === "string" ? p : p && typeof p === "object" && typeof (p as { filename?: string }).filename === "string" ? (p as { filename: string }).filename : null);

/** «02:00:00» -> «2 ч», «01:30:00» -> «1 ч 30 мин». */
function duration(v: string | null | undefined): string | null {
  const m = v?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (!h && !min) return null;
  return [h ? `${h} ч` : "", min ? `${min} мин` : ""].filter(Boolean).join(" ");
}

/** Название экскурсии приходит как «– «Пешеходная …»»: убираем маркер и внешние кавычки. */
const excursionName = (s: string) => plain(s).replace(/^[–—-]\s*/, "").replace(/^[«"](.*)[»"]$/, "$1").trim();

/* ---------- Сырые типы API (только нужные поля) ---------- */

type RawExcursion = {
  id?: number; name?: string; type?: string; description?: string; length?: string; priceAdult?: number; priceChild?: number;
  included?: number | boolean; timeStart?: string; timeEnd?: string; images?: unknown;
};
type RawCruise = {
  ship?: { photo?: { path?: string } };
  timetable?: {
    place?: string; dateArrival?: string | null; dateDeparture?: string | null; description?: string | null; hideDate?: boolean; hideTime?: boolean;
    excursions?: RawExcursion[] | null; cityImages?: { filename?: string }[] | null;
  }[];
  includedInPrice?: { items?: { title?: string }[] };
  notIncludedInPrice?: { items?: { title?: string }[] };
  include?: string; additional?: string;
  photos?: unknown[];
  sug?: { title?: string; descr?: string }[];
  discounts?: { type?: { name?: string }; values?: { amount?: number; title?: string; description?: string; timeStart?: string; timeEnd?: string }[] }[];
  timetablePdf?: string; timetableDoc?: string; map?: string;
  cabinCapacity?: { total?: number; free?: number };
  childAge?: string | null;
  beautifulName?: string | null; nights?: number | null; description?: string | null; routeBottomText?: string | null; important?: string | null;
};
type RawCabin = {
  name?: string; type_id?: number; deck?: string; status?: number;
  places?: { status?: number }[] | Record<string, { status?: number }>;
};
type RawCabins = {
  prices?: Record<string, {
    type_name?: string; type_description?: string;
    prices?: { default?: number; main_bottom?: { adult?: number } | number; default_currencies?: { rub?: number }; main_bottom_currencies?: { rub?: number }; discount_percent?: number };
    services?: { name?: string; icon?: string }[] | Record<string, { name?: string; icon?: string }>;
  }>;
  cruiseDues?: { portDueSize?: number; serviceDueSize?: number; fuelDueSize?: number } | null;
  /* Каюты поштучно: статус 0 — свободна (сверено с cabinCapacity.free). */
  cabins?: Record<string, RawCabin> | RawCabin[];
  svgScheme?: { url?: string } | null;
};
type RawShip = {
  name?: string; stars?: number; operatorBrandName?: string; operatorName?: string; descriptionBig?: string; description?: string; video?: string;
  techSpecifications?: { length?: number | null; width?: number | null; passengers?: number | null };
  decks?: { name?: string; position?: number }[];
  photos?: { filename?: string; description?: string }[];
  cabinTypes?: { id?: number; photos?: string[] }[];
  typeName?: string;
  captain?: string; criuseDirector?: string; restaurantDirector?: string;
  files?: {
    scheme?: { path?: string } | null;
    captainPhoto?: { path?: string } | null; cruiseDirectorPhoto?: { path?: string } | null; restaurantDirectorPhoto?: { path?: string } | null;
  };
  svgScheme?: { url?: string } | null;
};

const usefulLines = (items: string[]) => [...new Set(items.map((item) => item.replace(/^[•–—-]\s+/, "").trim()).filter((item) => /[\p{L}\p{N}]/u.test(item)))];
/* Пункт Infoflot — это кусок HTML: первая строка — сам пункт, дальше подпункты «•», скрытый аккордеон (например, таблица
   портовых сборов по сезонам) и ссылка «(ознакомиться)» на PDF. Раньше всё резалось в плоский список, и каждая строка таблицы
   становилась отдельным пунктом с галочкой. Теперь один пункт API — один пункт на сайте, остальное в подробностях. */
const OPEN_LINK = /\s*\(\s*ознакомиться\s*\)\s*/giu;
function termItems(items?: { title?: string }[]): TermItem[] {
  const out: TermItem[] = [];
  for (const item of items ?? []) {
    const html = item.title ?? "";
    const href = html.match(/href="(https?:\/\/[^"]+)"/u)?.[1]?.replace(/&amp;/g, "&") ?? null;
    const rows = usefulLines(paragraphs(html)).map((l) => l.replace(OPEN_LINK, " ").replace(/^[•·]\s*/u, "").trim()).filter(Boolean);
    if (!rows.length) continue;
    const [text, ...details] = rows;
    if (out.some((t) => t.text === text)) continue;
    out.push({ text: text.replace(/[:\s]+$/u, ""), details, link: href });
  }
  return out;
}
const asTerms = (lines: string[]): TermItem[] => lines.map((text) => ({ text, details: [], link: null }));

/* Описание судна Infoflot: заголовки разделов — отдельные <strong>…<br></strong> вне абзацев («РАЗМЕЩЕНИЕ», «ПИТАНИЕ»).
   Внутри абзацев <strong> тоже бывает («На завтрак:»), но без <br> перед закрытием — его не трогаем.
   Заголовки капсом приводим к обычному виду: «Размещение». Пустые разделы отбрасываем. */
const SECTION_HEAD = /<strong>\s*(?:<span[^>]*>)?([^<]*)(?:<\/span>)?\s*<br\s*\/?>\s*<\/strong>/giu;
function shipSections(html: string | null | undefined): { title: string | null; text: string[] }[] {
  if (!html) return [];
  const out: { title: string | null; text: string[] }[] = [];
  let title: string | null = null;
  let last = 0;
  const push = (chunk: string) => {
    const text = usefulLines(paragraphs(chunk));
    if (text.length) out.push({ title, text });
  };
  for (const m of html.matchAll(SECTION_HEAD)) {
    push(html.slice(last, m.index));
    const raw = plain(m[1]);
    title = raw ? (raw === raw.toUpperCase() ? raw[0] + raw.slice(1).toLowerCase() : raw) : null;
    last = m.index! + m[0].length;
  }
  push(html.slice(last));
  return out;
}

/* Шаблонные описания Infoflot приходят парами строк «Экскурсии, включенные в стоимость» / «Нет»: подпись без точки и короткое
   значение. Склеиваем в одну строку «Экскурсии, включенные в стоимость: нет», иначе в анонсе висит отдельное «Нет». */
function labelPairs(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const label = lines[i], value = lines[i + 1];
    if (value && !/[.!?:;»"]$/u.test(label) && label.length <= 60 && value.length <= 40 && !/[.!?]$/u.test(value)) {
      out.push(`${label}: ${value[0].toLowerCase()}${value.slice(1)}`);
      i++;
    } else out.push(label);
  }
  return out;
}

/* ---------- Загрузка ---------- */

export async function fetchCruiseDetails(id: number, shipId?: number): Promise<CruiseDetails | null> {
  const [c, cab, s] = await Promise.all([
    call<RawCruise>(`/cruises/${id}`),
    call<RawCabins>(`/cruises/${id}/cabins`),
    shipId ? call<RawShip>(`/ships/${shipId}`, 3600) : Promise.resolve(null),
  ]);
  if (!c && !cab && !s) return null;

  const ports: Port[] = (c?.timetable ?? []).map((t) => ({
    place: t.place ?? "",
    arrival: t.hideDate ? null : (t.dateArrival?.slice(0, 16).replace(" ", "T") ?? null),
    departure: t.hideDate ? null : (t.dateDeparture?.slice(0, 16).replace(" ", "T") ?? null),
    timeHidden: !!t.hideTime,
    program: parsePortProgram(t.description, t.place ?? ""),
    photos: (t.cityImages ?? []).map((p) => p.filename).filter((u): u is string => !!u).slice(0, 4),
    excursions: (t.excursions ?? []).map((e) => ({
      id: e.id ?? 0,
      name: excursionName(e.name ?? ""),
      kind: e.type ?? "",
      text: paragraphs(e.description),
      length: duration(e.length),
      priceAdult: e.priceAdult ?? 0,
      priceChild: e.priceChild ?? 0,
      included: !!e.included,
      start: e.timeStart?.slice(0, 5) ?? null,
      end: e.timeEnd?.slice(0, 5) ?? null,
    })).filter((e) => e.name),
  }));

  const cabinsByType = new Map<string, RawCabin[]>();
  for (const cabin of Object.values(cab?.cabins ?? {})) {
    if (cabin.type_id == null) continue;
    const type = String(cabin.type_id);
    const list = cabinsByType.get(type) ?? [];
    list.push(cabin);
    cabinsByType.set(type, list);
  }
  const cabinPhotos = new Map((s?.cabinTypes ?? []).map((t) => [String(t.id), (t.photos ?? []).slice(0, 6)]));
  const cabins: CabinCategory[] = Object.entries(cab?.prices ?? {})
    .map(([cid, p]) => {
      const mb = p.prices?.main_bottom;
      const main = p.prices?.main_bottom_currencies?.rub ?? (typeof mb === "number" ? mb : mb?.adult);
      const def = p.prices?.default_currencies?.rub ?? p.prices?.default;
      const price = main && main > 0 ? main : def ?? 0;
      const services = Array.isArray(p.services) ? p.services : Object.values(p.services ?? {});
      const serviceIcons: Record<string, string> = {};
      for (const x of services) { const n = plain(x.name); if (n && x.icon) serviceIcons[n] = x.icon; }
      /* «Смотреть видеопрезентацию каюты» — ссылка в HTML, после разбора остаётся текстом без ссылки: убираем. */
      const text = usefulLines(paragraphs(p.type_description)).filter((line) => !/^смотреть\s+видео/iu.test(line));
      const hotel = /размещени\p{L}*\s+в\s+[^.!?]*(?:гостиниц|отел)/iu.test(text.join(" "));
      const units = cabinsByType.get(cid) ?? [];
      const soldOut = !hotel && units.length > 0 && units.every((cabin) =>
        typeof cabin.status === "number" && cabin.status !== 0 &&
        Object.values(cabin.places ?? {}).every((place) => typeof place.status === "number" && place.status !== 0),
      );
      const freeCabins = units
        .flatMap((cabin) => cabin.status === 0 && cabin.name ? [{ name: String(cabin.name), deck: plain(cabin.deck) }] : [])
        .sort((a, b) => a.name.localeCompare(b.name, "ru", { numeric: true }));
      return {
        id: cid,
        name: plain(p.type_name) || "Каюта",
        hotel,
        text,
        price,
        oldPrice: def && price && def > price ? def : null,
        discount: Math.round(p.prices?.discount_percent ?? 0),
        services: usefulLines(services.map((x) => plain(x.name))),
        serviceIcons,
        photos: cabinPhotos.get(cid) ?? [],
        freeCabins,
        soldOut,
      };
    })
    .filter((x) => x.price > 0)
    .sort((a, b) => a.price - b.price);

  const inc = termItems(c?.includedInPrice?.items);
  const add = termItems(c?.notIncludedInPrice?.items);
  const d = cab?.cruiseDues;
  const tech = s?.techSpecifications;

  return {
    shipCover: c?.ship?.photo?.path,
    ports,
    include: inc.length ? inc : asTerms(usefulLines(paragraphs(c?.include))),
    additional: add.length ? add : asTerms(usefulLines(paragraphs(c?.additional))),
    cabins,
    dues: d ? { port: d.portDueSize, service: d.serviceDueSize, fuel: d.fuelDueSize } : null,
    ship: s
      ? {
          name: s.name ?? "",
          stars: s.stars ?? 0,
          text: paragraphs(s.descriptionBig || s.description),
          length: tech?.length ?? null,
          width: tech?.width ?? null,
          passengers: tech?.passengers ?? null,
          decks: (s.decks ?? []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((x) => x.name ?? "").filter(Boolean),
          photos: (s.photos ?? []).map((p) => ({ url: p.filename ?? "", caption: plain(p.description) })).filter((p) => p.url),
          video: s.video || null,
          operator: plain(s.operatorBrandName || s.operatorName || ""),
          sections: shipSections(s.descriptionBig || s.description),
          type: plain(s.typeName),
          crew: [
            { role: "Капитан", name: plain(s.captain), photo: s.files?.captainPhoto?.path ?? null },
            { role: "Круиз-директор", name: plain(s.criuseDirector), photo: s.files?.cruiseDirectorPhoto?.path ?? null },
            { role: "Шеф ресторана", name: plain(s.restaurantDirector), photo: s.files?.restaurantDirectorPhoto?.path ?? null },
          ].filter((m) => m.name),
        }
      : null,
    gallery: (c?.photos ?? []).map(photoUrl).filter((u): u is string => !!u),
    offers: (c?.sug ?? []).map((o) => ({ title: plain(o.title), text: paragraphs(o.descr) })).filter((o) => o.title && o.text.length),
    discounts: (c?.discounts ?? []).flatMap(({ type, values }) => (values ?? []).flatMap((value) => {
      const name = plain(value.title) || plain(type?.name);
      if (!name || typeof value.amount !== "number" || value.amount === 0) return [];
      return [{ name, amount: value.amount, start: value.timeStart?.slice(0, 10), end: value.timeEnd?.slice(0, 10),
        text: usefulLines(paragraphs(value.description)), surcharge: /доплат|нацен/iu.test(name) }];
    })),
    docs: { pdf: c?.timetablePdf, doc: c?.timetableDoc, map: c?.map },
    capacity: c?.cabinCapacity?.total ? { total: c.cabinCapacity.total, free: c.cabinCapacity.free ?? 0 } : null,
    childAge: c?.childAge ?? null,
    title: cleanTitle(plain(c?.beautifulName)),
    nights: c?.nights || null,
    ...(() => {
      /* Анонс не повторяет «Важно»: Infoflot кладёт одну и ту же фразу про визу и туда, и в строку под маршрутом. */
      const important = usefulLines(paragraphs(c?.important));
      const known = important.join(" ").toLowerCase();
      const fresh = (text: string) => text.split(/(?<=[.!?])\s+/u).filter((x) => x && !known.includes(x.replace(/[.!?]$/u, "").toLowerCase())).join(" ").trim();
      const routeNote = fresh(plain(c?.routeBottomText)) || null;
      /* И описание не повторяет строку под маршрутом (бывает одна и та же фраза в обоих полях). */
      const description = labelPairs(usefulLines(paragraphs(c?.description))).map(fresh)
        .filter((x) => x && !(routeNote && routeNote.toLowerCase().includes(x.replace(/[.!?]$/u, "").toLowerCase())));
      return { important, description, routeNote };
    })(),
    deckScheme: (() => {
      const svg = cab?.svgScheme?.url || s?.svgScheme?.url || null;
      const image = s?.files?.scheme?.path || null;
      return svg || image ? { svg: svg ? encodeURI(decodeURI(svg)) : null, image } : null;
    })(),
  };
}
