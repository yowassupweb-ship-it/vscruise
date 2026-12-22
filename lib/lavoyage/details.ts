/* Подробности круиза для витрины на API ЛаВояж.
   API /ai/api/v1/cruises отдаёт всё, что нужно карточке (маршрут по дням,
   каюты, акции, отзывы, визы), но не имеет отдельного метода «круиз по id»
   и не содержит описаний портов, экскурсий, теплохода и «что включено».
   Эти данные есть в публичной карточке круиза на lavoyage.ru: она отвечает
   JSON на POST с rendertype=client. Поэтому scripts/lavoyage/fetch.mjs
   сохраняет сырые карточки API в data/lavoyage/details.json, а страница
   круиза достаёт богатую карточку по URL лениво (с кэшем в памяти и на диске)
   и объединяет её с локальными данными. Детальные категории кают (название,
   описание, фото, план, площадь, палуба и цена) лежат на шаге выбора категории
   /{sea_cruise|rivers_cruise}/categories/?pack=… — его тоже читаем лениво.
   Если карточка недоступна, страница остаётся на минимальных данных API. */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { paragraphs, type CabinCategory, type CruiseDetails, type Excursion, type Offer, type Port, type ShipInfo, type TermItem } from "@/lib/cruises/types";
import { parsePortProgram, type ProgramBlock } from "@/lib/cruises/program";

type RawRouteRow = { day?: number; date?: string; port?: string; arrival?: string; departure?: string };
type RawCabin = { type?: string; available?: boolean; price?: number };
type RawCruise = {
  title?: string;
  company?: string;
  ship?: string;
  region?: string;
  departure_date?: string;
  nights?: number;
  image?: string;
  route?: RawRouteRow[];
  ports?: string[];
  price_from?: { amount?: number; currency?: string };
  price_from_rub_estimate?: number;
  cabins?: RawCabin[];
  url?: string;
  packages?: { with_flight?: { amount?: number; currency?: string }; flight_from?: string };
  promotions?: string[];
  reviews?: { count?: number; rating?: number; rated?: number };
  visas?: string[];
  type?: string;
};

/* ---------- Сырой JSON публичной карточки круиза (POST rendertype=client) ---------- */

type RichPortExcursion = { excursionName?: string; excursionDescription?: string };
type RichPort = {
  portNameRu?: string;
  description?: string;
  photos?: string[];
  excursions?: Record<string, RichPortExcursion> | RichPortExcursion[];
};
type RichItineraryRow = {
  date?: number;
  activityDate?: string;
  sailDate?: string;
  portNameRu?: string;
  portName?: string;
  portid?: number;
  description?: string;
};
type RichAction = { client?: { title?: string; percent?: string; desc?: string; type?: string } };
type RichLinerPhoto = { SRC?: string; DESCRIPTION?: string };
type RichPage = {
  default?: {
    ItemSea?: {
      itenary?: RichItineraryRow[];
      ACTIONS_BONUSES?: { data?: Record<string, RichAction> };
      UNIQ_PACKAGE?: { packlink?: string; PACKAGE?: string; saildate?: string; shipid?: number | string; shipCode?: string };
    };
  };
  Ports?: { getPorts?: Record<string, RichPort> };
  Liner?: {
    getLiner?: {
      desc?: string;
      photos?: RichLinerPhoto[];
      launching?: string;
      passAmount?: string;
      length?: string;
      decksCount?: string;
      games?: string;
      childClubs?: string;
      tips?: string;
    };
  };
  getWhatsIncluded?: { cruise?: { included?: string; payment?: string } };
};

/* ---------- Шаг выбора категории каюты (/{section}/categories/?pack=…) ---------- */

type RawCabinCategory = {
  Fare?: string;
  Location?: string;
  Class?: number;
  Cost?: Record<string, number | string>;
  TotalCost?: Record<string, number | string>;
  categoryCode?: string;
  cabinData?: {
    id?: string;
    code?: string;
    name?: string;
    text?: string;
    class?: string;
    ss?: string;
    ss_balcony?: string;
    room_photo?: string;
    room_photos?: { url?: string }[];
    room_plan?: string;
    max_pax?: number | string;
  };
  decksList?: string[];
  fareInf?: { name_ru?: string; description?: string; description_ru?: string };
};
type CategoriesData = {
  guestsCount?: number | string;
  sortedCategoryList?: Record<string, Record<string, RawCabinCategory>> | null;
};

const FILE = process.env.LAVOYAGE_DETAILS_FILE || path.join(process.cwd(), "data", "lavoyage", "details.json");
const RICH_DIR = path.join(path.dirname(FILE), "rich");
const CATS_DIR = path.join(path.dirname(FILE), "cats");
const CHUNK_DIR = path.join(path.dirname(FILE), "details");
const CHUNK_COUNT = 128;
const CHUNK_MEMORY_LIMIT = 16;
const RICH_OK_TTL = 12 * 60 * 60 * 1000;
const RICH_FAIL_TTL = 2 * 60 * 1000;
const RICH_MEMORY_LIMIT = 20;

let cache: { stamp: string; map: Record<string, RawCruise>; promise?: Promise<Record<string, RawCruise>> } | null = null;

async function loadDetails(): Promise<Record<string, RawCruise>> {
  const st = await stat(/* turbopackIgnore: true */ FILE);
  const stamp = String(st.mtimeMs);
  if (cache?.stamp === stamp && !cache.promise) return cache.map;
  if (cache?.promise && cache.stamp === stamp) return cache.promise;
  const promise = readFile(/* turbopackIgnore: true */ FILE, "utf8").then((text) => {
    const map = JSON.parse(text) as Record<string, RawCruise>;
    cache = { stamp, map };
    return map;
  });
  cache = { stamp, map: cache?.stamp === stamp ? cache.map : {}, promise };
  return promise;
}

/* Карточки разбиты на 128 файлов data/lavoyage/details/000.json…: тянуть и держать
   в памяти весь details.json (56 МБ, ~250 МБ RSS) на слабом сервере нельзя. */
const chunkCache = new Map<string, { stamp: string; map: Record<string, RawCruise> }>();
const chunkInflight = new Map<string, Promise<{ stamp: string; map: Record<string, RawCruise> } | null>>();

function chunkFile(id: string): string {
  const numeric = Number(id);
  const bucket = Number.isFinite(numeric)
    ? ((Math.trunc(numeric) % CHUNK_COUNT) + CHUNK_COUNT) % CHUNK_COUNT
    : [...id].reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) % CHUNK_COUNT, 0);
  return path.join(CHUNK_DIR, `${String(bucket).padStart(3, "0")}.json`);
}

async function loadChunk(file: string): Promise<{ stamp: string; map: Record<string, RawCruise> } | null> {
  let running = chunkInflight.get(file);
  if (running) return running;
  running = (async () => {
    try {
      const st = await stat(/* turbopackIgnore: true */ file);
      const stamp = String(st.mtimeMs);
      const hit = chunkCache.get(file);
      if (hit?.stamp === stamp) {
        chunkCache.delete(file);
        chunkCache.set(file, hit);
        return hit;
      }
      const map = JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8")) as Record<string, RawCruise>;
      const entry = { stamp, map };
      chunkCache.delete(file);
      chunkCache.set(file, entry);
      while (chunkCache.size > CHUNK_MEMORY_LIMIT) {
        const oldest = chunkCache.keys().next().value;
        if (!oldest) break;
        chunkCache.delete(oldest);
      }
      return entry;
    } catch {
      return null;
    }
  })().finally(() => chunkInflight.delete(file));
  chunkInflight.set(file, running);
  return running;
}

async function loadRaw(id: string): Promise<RawCruise | undefined> {
  const chunk = await loadChunk(chunkFile(id));
  if (chunk) return chunk.map[id];
  const map = await loadDetails();
  return map[id];
}

const richCache = new Map<string, { at: number; data: RichPage | null }>();
const richInflight = new Map<string, Promise<RichPage | null>>();

async function readRichDisk(id: string): Promise<RichPage | null> {
  try {
    const file = path.join(RICH_DIR, `${id}.json`);
    const st = await stat(/* turbopackIgnore: true */ file);
    if (Date.now() - st.mtimeMs > RICH_OK_TTL) return null;
    return JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8")) as RichPage;
  } catch {
    return null;
  }
}

async function loadRich(raw: RawCruise, id: string): Promise<RichPage | null> {
  const cached = richCache.get(id);
  if (cached) {
    const ttl = cached.data ? RICH_OK_TTL : RICH_FAIL_TTL;
    if (Date.now() - cached.at < ttl) return cached.data;
  }
  const running = richInflight.get(id);
  if (running) return running;

  const task = (async (): Promise<RichPage | null> => {
    const disk = await readRichDisk(id);
    if (disk) {
      rememberRich(id, disk);
      return disk;
    }
    if (!raw.url) return null;
    let url: URL;
    try {
      url = new URL(raw.url);
      if (!/(^|\.)lavoyage\.ru$/i.test(url.hostname)) return null;
      url.search = "";
    } catch {
      return null;
    }
    try {
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/plain, */*",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
          "Accept-Language": "ru-RU,ru;q=0.9",
        },
        body: "rendertype=client",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as RichPage;
      if (!data || typeof data !== "object" || (!data.default && !data.Ports && !data.Liner && !data.getWhatsIncluded)) {
        throw new Error("empty rich page");
      }
      rememberRich(id, data);
      void mkdir(/* turbopackIgnore: true */ RICH_DIR, { recursive: true })
        .then(() => writeFile(/* turbopackIgnore: true */ path.join(RICH_DIR, `${id}.json`), JSON.stringify(data), "utf8"))
        .catch(() => {});
      return data;
    } catch {
      rememberRich(id, null);
      return null;
    }
  })().finally(() => richInflight.delete(id));
  richInflight.set(id, task);
  return task;
}

function rememberRich(id: string, data: RichPage | null) {
  if (!richCache.has(id) && richCache.size >= RICH_MEMORY_LIMIT) {
    const oldest = richCache.keys().next().value;
    if (oldest) richCache.delete(oldest);
  }
  richCache.set(id, { at: Date.now(), data });
}

/* Достаём initUserNameSpace['ItemSea'] = {…} из HTML шага категорий: это JSON внутри inline-скрипта,
   поэтому ищем парную закрывающую скобку с учётом строк, а не регуляркой. */
function parseItemSeaFromHtml(html: string): { sortedCategoryList?: Record<string, Record<string, RawCabinCategory>> | null; guestsCount?: number | string } | null {
  const marker = /initUserNameSpace\[['"]ItemSea['"]\]\s*=\s*/u.exec(html);
  if (!marker) return null;
  const start = html.indexOf("{", marker.index + marker[0].length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) { end = i + 1; break; }
    }
  }
  if (end < 0) return null;
  try {
    const parsed = JSON.parse(html.slice(start, end)) as { sortedCategoryList?: Record<string, Record<string, RawCabinCategory>> | null; guestsCount?: number | string };
    return { sortedCategoryList: parsed.sortedCategoryList ?? null, guestsCount: parsed.guestsCount };
  } catch {
    return null;
  }
}

const catsCache = new Map<string, { at: number; data: CategoriesData | null }>();
const catsInflight = new Map<string, Promise<CategoriesData | null>>();

async function readCatsDisk(id: string): Promise<CategoriesData | null> {
  try {
    const file = path.join(CATS_DIR, `${id}.json`);
    const st = await stat(/* turbopackIgnore: true */ file);
    if (Date.now() - st.mtimeMs > RICH_OK_TTL) return null;
    return JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8")) as CategoriesData;
  } catch {
    return null;
  }
}

function rememberCats(id: string, data: CategoriesData | null) {
  if (!catsCache.has(id) && catsCache.size >= RICH_MEMORY_LIMIT) {
    const oldest = catsCache.keys().next().value;
    if (oldest) catsCache.delete(oldest);
  }
  catsCache.set(id, { at: Date.now(), data });
}

async function loadCategories(raw: RawCruise, id: string, rich: RichPage | null): Promise<CategoriesData | null> {
  const cached = catsCache.get(id);
  if (cached) {
    const ttl = cached.data ? RICH_OK_TTL : RICH_FAIL_TTL;
    if (Date.now() - cached.at < ttl) return cached.data;
  }
  const running = catsInflight.get(id);
  if (running) return running;

  const task = (async (): Promise<CategoriesData | null> => {
    const disk = await readCatsDisk(id);
    if (disk) {
      rememberCats(id, disk);
      return disk;
    }
    const pack = rich?.default?.ItemSea?.UNIQ_PACKAGE?.packlink;
    if (!pack) return null;
    let section = raw.type === "sea" ? "sea_cruise" : "rivers_cruise";
    try {
      const first = new URL(raw.url || "").pathname.split("/").filter(Boolean)[0];
      if (first === "sea_cruise" || first === "rivers_cruise") section = first;
    } catch {
      /* оставляем section по типу */
    }
    const url = `https://lavoyage.ru/${section}/categories/?pack=${encodeURIComponent(pack)}`;
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
          "Accept-Language": "ru-RU,ru;q=0.9",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseItemSeaFromHtml(await res.text());
      const data: CategoriesData = { sortedCategoryList: parsed?.sortedCategoryList ?? null, guestsCount: parsed?.guestsCount };
      const hasCategories = !!data.sortedCategoryList && Object.values(data.sortedCategoryList).some((group) => group && Object.keys(group).length > 0);
      if (!hasCategories) data.sortedCategoryList = null;
      rememberCats(id, data);
      if (data.sortedCategoryList) {
        void mkdir(/* turbopackIgnore: true */ CATS_DIR, { recursive: true })
          .then(() => writeFile(/* turbopackIgnore: true */ path.join(CATS_DIR, `${id}.json`), JSON.stringify(data), "utf8"))
          .catch(() => {});
      }
      return data;
    } catch {
      rememberCats(id, null);
      return null;
    }
  })().finally(() => catsInflight.delete(id));
  catsInflight.set(id, task);
  return task;
}

/* ---------- Преобразование данных ---------- */

const isoDateTime = (date: string | undefined, time: string | undefined) =>
  date && time ? `${date}T${time.slice(0, 5)}` : null;

function addDays(iso: string | undefined, offset: number): string | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString().slice(0, 10);
}

function absoluteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const pathname = value.startsWith("/") ? value : `/${value}`;
  /* Исходники /upload/uf/… на сайте-агрегаторе тяжёлые (0,4–1,2 МБ) и отдаются
     по 10–30 секунд. У Lavoyage есть кэш уменьшенных копий: тот же путь под
     /static/cache/1000x667-2/ — 100–160 КБ и открывается в разы быстрее. */
  if (pathname.startsWith("/upload/")) return `https://lavoyage.ru/static/cache/1000x667-2${pathname}`;
  return `https://lavoyage.ru${pathname}`;
}

const normName = (value: string | null | undefined) =>
  String(value || "").toLocaleLowerCase("ru").replace(/\s+/g, " ").trim();

function richDate(row: RichItineraryRow | undefined): string | undefined {
  const direct = row?.activityDate?.slice(0, 10) || row?.sailDate?.slice(0, 10);
  if (direct && /^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
  if (row?.date) {
    /* Время в карточке — полночь по Москве (UTC+3): прибавляем сдвиг, чтобы не уехать на предыдущий день. */
    const dt = new Date((row.date + 3 * 3600) * 1000);
    return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString().slice(0, 10);
  }
  return undefined;
}

/* HTML «что включено / оплачивается отдельно» -> пункты списка. Строки без маркера
   («Дополнительные привилегии…», «Обращаем ваше внимание…») становятся группами,
   а следующие за ними пункты — их раскрывающимися подробностями. */
function termItemsFromHtml(html: string | undefined): TermItem[] {
  const out: TermItem[] = [];
  let group: TermItem | null = null;
  let last: TermItem | null = null;
  for (const line of paragraphs(html)) {
    const bullet = /^[•·]\s*/.test(line);
    const text = line.replace(/^[•·]\s*/, "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (!bullet) {
      if (/^в\s+стоимость\s+круиза\s+/iu.test(text)) continue;
      group = { text: text.replace(/[:：]\s*$/u, ""), details: [], link: null };
      out.push(group);
      last = group;
      continue;
    }
    const sub = text.match(/^[-–—]\s+(.+)$/u);
    if (sub && last && /[:：]\s*$/u.test(last.text)) {
      last.details.push(sub[1].trim());
      continue;
    }
    if (group) {
      group.details.push(text);
    } else {
      const item: TermItem = { text, details: [], link: null };
      out.push(item);
      last = item;
    }
  }
  return out;
}

const normalizeOfferTitle = (title: string) => title.toLocaleLowerCase("ru").replace(/c/g, "с").replace(/ё/g, "е").trim();

function offersFromRich(raw: RawCruise, rich: RichPage | null): Offer[] {
  const out: Offer[] = [];
  const seen = new Set<string>();
  const add = (title: string, text: string[]) => {
    const key = normalizeOfferTitle(title);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ title: title.trim(), text });
  };
  const actions = rich?.default?.ItemSea?.ACTIONS_BONUSES?.data ?? {};
  for (const action of Object.values(actions)) {
    const title = String(action?.client?.title || "").trim();
    if (title) add(title, paragraphs(action.client?.desc));
  }
  for (const title of raw.promotions ?? []) {
    const clean = String(title || "").trim();
    if (clean) add(clean, []);
  }
  return out;
}

function shipFromRaw(raw: RawCruise, rich: RichPage | null): ShipInfo | null {
  const shipName = String(raw.ship || raw.company || "").trim();
  if (!shipName) return null;
  const liner = rich?.Liner?.getLiner;
  const description = paragraphs(liner?.desc);
  const sections: { title: string | null; text: string[] }[] = [];
  if (description.length) sections.push({ title: null, text: description });
  const games = paragraphs(liner?.games);
  if (games.length) sections.push({ title: "Развлечения на борту", text: games });
  const childClubs = paragraphs(liner?.childClubs);
  if (childClubs.length) sections.push({ title: "Детям", text: childClubs });
  const tips = paragraphs(liner?.tips);
  if (tips.length) sections.push({ title: "Чаевые и сервисный сбор", text: tips });

  const photos: { url: string; caption: string }[] = [];
  const seenPhotos = new Set<string>();
  for (const photo of liner?.photos ?? []) {
    const url = absoluteUrl(photo?.SRC);
    if (!url || seenPhotos.has(url)) continue;
    seenPhotos.add(url);
    photos.push({ url, caption: String(photo?.DESCRIPTION || shipName).trim() });
    if (photos.length >= 12) break;
  }

  const toNumber = (value: unknown): number | null => {
    const match = String(value ?? "").replace(",", ".").match(/\d+(?:\.\d+)?/);
    const number = match ? Number(match[0]) : NaN;
    return Number.isFinite(number) && number > 0 ? number : null;
  };
  const starsMatch = String(liner?.desc || "").slice(0, 600).match(/(\d(?:[.,]\d)?)\s*\*/);
  const parsedStars = starsMatch ? Math.round(Number(starsMatch[1].replace(",", "."))) : 0;
  const stars = parsedStars >= 1 && parsedStars <= 5 ? parsedStars : 0;
  const image = raw.image || undefined;

  return {
    name: shipName,
    stars,
    text: description,
    length: toNumber(liner?.length),
    width: null,
    passengers: toNumber(liner?.passAmount),
    decks: [],
    photos,
    video: null,
    operator: String(raw.company || ""),
    sections,
    type: raw.type === "sea" ? "Лайнер" : "Теплоход",
    crew: [],
  };
}

function portsFromRaw(raw: RawCruise, rich: RichPage | null): Port[] {
  const route = raw.route ?? [];
  const richItinerary = rich?.default?.ItemSea?.itenary ?? [];
  const richPorts = rich?.Ports?.getPorts ?? {};
  const used = new Set<number>();

  const takeRichRow = (date: string | undefined, place: string, index: number): RichItineraryRow | undefined => {
    const free = richItinerary.map((row, i) => ({ row, i })).filter(({ i }) => !used.has(i));
    const same = free.find(({ row }) => richDate(row) === date && normName(row.portNameRu || row.portName) === normName(place));
    const byDate = free.find(({ row }) => richDate(row) === date);
    const byName = free.find(({ row }) => normName(row.portNameRu || row.portName) === normName(place));
    let pick = same ?? byDate ?? byName;
    if (!pick && richItinerary.length === route.length && !used.has(index)) pick = { row: richItinerary[index], i: index };
    if (!pick) return undefined;
    used.add(pick.i);
    return pick.row;
  };

  return route.flatMap((row, index) => {
    const place = String(row?.port || "").trim();
    if (!place) return [];
    const date = row.date || addDays(raw.departure_date, (Number(row.day) || index + 1) - 1) || addDays(raw.departure_date, index);
    const richRow = takeRichRow(date, place, index);
    const portData = richRow?.portid != null ? richPorts[String(richRow.portid)] : undefined;

    const program: ProgramBlock[] = [];
    if (portData?.description) program.push(...parsePortProgram(portData.description, place));
    if (richRow?.description) program.push(...parsePortProgram(richRow.description, place));

    const photos = [...new Set((portData?.photos ?? []).map(absoluteUrl).filter((url): url is string => Boolean(url)))];

    const rawExcursions = portData?.excursions;
    const excursionEntries: [string, RichPortExcursion][] = Array.isArray(rawExcursions)
      ? rawExcursions.map((value, i) => [String(i + 1), value])
      : Object.entries(rawExcursions ?? {});
    const excursions: Excursion[] = excursionEntries.flatMap(([key, value], i) => {
      const name = String(value?.excursionName || "").trim();
      if (!name) return [];
      return [{
        id: Number(key) || i + 1,
        name,
        kind: "",
        text: paragraphs(value?.excursionDescription),
        length: null,
        priceAdult: 0,
        priceChild: 0,
        included: false,
        start: null,
        end: null,
      }];
    });

    return [{
      place,
      date,
      arrival: isoDateTime(date, row.arrival),
      departure: isoDateTime(date, row.departure),
      timeHidden: !row.arrival && !row.departure,
      program,
      photos,
      excursions,
    }];
  });
}

function rubAmount(value: Record<string, number | string> | undefined): number {
  if (!value) return 0;
  for (const [key, amount] of Object.entries(value)) {
    if (key.toLowerCase() === "рб" || key.toLowerCase() === "rub" || key.toLowerCase() === "rur") {
      const n = Number(amount);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return 0;
}

function cabinsFromCategories(raw: RawCruise, cats: CategoriesData | null, rate: number): CabinCategory[] {
  const groups = cats?.sortedCategoryList;
  if (!groups) return [];
  const guests = Math.max(1, Number(cats?.guestsCount) || 2);
  const rawPriceByType = new Map<string, number>();
  for (const cabin of raw.cabins ?? []) {
    const type = normName(cabin.type);
    const price = Math.round((Number(cabin.price) || 0) * rate);
    if (type && price > 0) rawPriceByType.set(type, price);
  }
  const out: CabinCategory[] = [];
  const seen = new Set<string>();
  for (const group of Object.values(groups)) {
    for (const [key, cat] of Object.entries(group ?? {})) {
      const cd = cat?.cabinData;
      if (!cd) continue;
      const categoryKey = String(cat.categoryCode || cd.id || key || out.length);
      if (seen.has(categoryKey)) continue;
      seen.add(categoryKey);
      const typeName = String(cd.class || cat.Location || "").trim();
      const name = String(cd.name || typeName || "Каюта").trim();
      if (!name) continue;

      const photos: string[] = [];
      const addPhoto = (value: string | null | undefined) => {
        const url = absoluteUrl(value);
        if (url && !photos.includes(url)) photos.push(url);
      };
      for (const photo of cd.room_photos ?? []) addPhoto(photo?.url);
      if (!photos.length) addPhoto(cd.room_photo);
      addPhoto(cd.room_plan);

      const text: string[] = [];
      const area = Number(String(cd.ss || "").replace(",", ".").match(/\d+(?:\.\d+)?/)?.[0]);
      if (Number.isFinite(area) && area > 0) text.push(`Площадь каюты ≈ ${area} м².`);
      const maxPax = Number(cd.max_pax);
      if (Number.isFinite(maxPax) && maxPax > 0) text.push(`Максимальная вместимость: ${maxPax} ${maxPax === 1 ? "человек" : "человека"}.`);
      text.push(...paragraphs(cd.text));
      const decks = (cat.decksList ?? []).map((deck) => String(deck).replace(/^\d+\//u, "").trim()).filter(Boolean);
      if (decks.length) text.push(`Палуба: ${decks.join(", ")}.`);

      const totalRub = rubAmount(cat.TotalCost) || rubAmount(cat.Cost);
      const price = totalRub > 0 ? Math.round(totalRub / guests) : Math.round(rawPriceByType.get(normName(typeName)) ?? 0);

      out.push({
        id: `lv-${categoryKey}`,
        name,
        hotel: false,
        text,
        price,
        oldPrice: null,
        discount: 0,
        services: [],
        serviceIcons: {},
        photos,
        freeCabins: [],
        soldOut: false,
      });
    }
  }
  return out;
}

export async function fetchLavoyageDetails(id: number): Promise<CruiseDetails | null> {
  const rawId = String(id >= 1_000_000 ? id - 1_000_000 : id);
  let raw: RawCruise | undefined;
  try {
    raw = await loadRaw(rawId);
  } catch {
    return null;
  }
  if (!raw) return null;

  const rich = await loadRich(raw, rawId);
  const cats = await loadCategories(raw, rawId, rich);

  const amount = Number(raw.price_from?.amount) || 0;
  const rub = Number(raw.price_from_rub_estimate) || 0;
  const rate = amount > 0 && rub > 0 ? rub / amount : 1;

  const ports = portsFromRaw(raw, rich);

  const detailedCabins = cabinsFromCategories(raw, cats, rate);
  const rawCabins: CabinCategory[] = (raw.cabins ?? []).map((c, index) => {
    const price = Math.round((Number(c.price) || 0) * rate);
    const available = c.available !== false;
    return {
      id: `lv-${index}`,
      name: String(c.type || "Каюта"),
      hotel: false,
      text: [],
      price,
      oldPrice: null,
      discount: 0,
      services: [],
      serviceIcons: {},
      photos: [],
      freeCabins: [],
      soldOut: !available,
    };
  }).filter((c) => c.name);
  const cabins = detailedCabins.length ? detailedCabins : rawCabins;

  const offers = offersFromRich(raw, rich);
  const important: string[] = [];
  if (raw.visas?.length) important.push(`Визы по маршруту: ${raw.visas.join(", ")}.`);
  const ship = shipFromRaw(raw, rich);
  const image = raw.image || undefined;

  const included = termItemsFromHtml(rich?.getWhatsIncluded?.cruise?.included);
  const additional = termItemsFromHtml(rich?.getWhatsIncluded?.cruise?.payment);

  const gallery: string[] = [];
  const addGallery = (url: string | null | undefined) => {
    if (url && !gallery.includes(url)) gallery.push(url);
  };
  addGallery(image);
  for (const port of ports) {
    if (gallery.length >= 9) break;
    addGallery(port.photos[0]);
  }
  for (const photo of (ship?.photos ?? []).slice(0, 3)) addGallery(photo.url);
  if (gallery.length > 12) gallery.length = 12;

  return {
    shipCover: ship?.photos[0]?.url || image,
    ports,
    include: included,
    additional,
    cabins,
    dues: null,
    ship,
    gallery,
    offers,
    discounts: [],
    docs: {},
    capacity: null,
    childAge: null,
    title: null,
    nights: Number(raw.nights) || null,
    description: [],
    routeNote: null,
    important,
    deckScheme: null,
    cabinsNote: cabins.length && !detailedCabins.length
      ? "Для этого заезда источник не отдал детальные категории кают — показаны только тип, наличие и цена."
      : null,
  };
}
