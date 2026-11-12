/* Живые данные круиза из Infoflot API для страницы /kruiz/[id]: программа с портами, фото городов и экскурсиями,
   каюты с описаниями, фото и удобствами, теплоход (описание, характеристики, палубы, фото), включено в цену,
   скидки и спецпредложения, документы. Только на сервере: ключ INFOFLOT_KEY не попадает в браузер.
   Каждый вызов кэшируется (круиз и каюты 10 минут, теплоход час). Не ответил API - страница строится из каталога. */

const BASE = "https://restapi.infoflot.com";

async function call<T>(path: string, revalidate = 600): Promise<T | null> {
  const key = process.env.INFOFLOT_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${BASE}${path}`, { headers: { "x-api-key": key }, next: { revalidate }, signal: AbortSignal.timeout(20_000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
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
  arrival: string | null;
  departure: string | null;
  timeHidden: boolean;
  text: string[];
  photos: string[];
  excursions: Excursion[];
};

export type CabinCategory = {
  id: string;
  name: string;
  text: string[];
  price: number;
  oldPrice: number | null;
  discount: number;
  services: string[];
  photos: string[];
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
};

export type Offer = { title: string; text: string[] };

export type CruiseDetails = {
  ports: Port[];
  include: string[];
  additional: string[];
  cabins: CabinCategory[];
  dues: { port?: number; service?: number; fuel?: number } | null;
  ship: ShipInfo | null;
  gallery: string[];
  offers: Offer[];
  discounts: string[];
  docs: { pdf?: string; doc?: string; map?: string };
  capacity: { total: number; free: number } | null;
  childAge: string | null;
};

/* ---------- Очистка текста ---------- */

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", quot: '"', laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…", lt: "<", gt: ">", apos: "'", bull: "•", middot: "·", deg: "°", sup2: "²", euro: "€" };
const decode = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);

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
  timetable?: {
    place?: string; dateArrival?: string | null; dateDeparture?: string | null; description?: string | null; hideDate?: boolean; hideTime?: boolean;
    excursions?: RawExcursion[] | null; cityImages?: { filename?: string }[] | null;
  }[];
  includedInPrice?: { items?: { title?: string }[] };
  notIncludedInPrice?: { items?: { title?: string }[] };
  include?: string; additional?: string;
  photos?: unknown[];
  sug?: { title?: string; descr?: string }[];
  discounts?: { type?: { name?: string }; values?: { amount?: number }[] }[];
  timetablePdf?: string; timetableDoc?: string; map?: string;
  cabinCapacity?: { total?: number; free?: number };
  childAge?: string | null;
};
type RawCabins = {
  prices?: Record<string, {
    type_name?: string; type_description?: string;
    prices?: { default?: number; main_bottom?: { adult?: number } | number; discount_percent?: number };
    services?: { name?: string }[] | Record<string, { name?: string }>;
  }>;
  cruiseDues?: { portDueSize?: number; serviceDueSize?: number; fuelDueSize?: number } | null;
};
type RawShip = {
  name?: string; stars?: number; operatorBrandName?: string; operatorName?: string; descriptionBig?: string; description?: string; video?: string;
  techSpecifications?: { length?: number | null; width?: number | null; passengers?: number | null };
  decks?: { name?: string; position?: number }[];
  photos?: { filename?: string; description?: string }[];
  cabinTypes?: { id?: number; photos?: string[] }[];
};

const lines = (items?: { title?: string }[]) => (items ?? []).map((i) => plain(i.title)).filter(Boolean);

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
    text: paragraphs(t.description),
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

  const cabinPhotos = new Map((s?.cabinTypes ?? []).map((t) => [String(t.id), (t.photos ?? []).slice(0, 6)]));
  const cabins: CabinCategory[] = Object.entries(cab?.prices ?? {})
    .map(([cid, p]) => {
      const mb = p.prices?.main_bottom;
      const main = typeof mb === "number" ? mb : mb?.adult;
      const def = p.prices?.default;
      const price = main ?? def ?? 0;
      const services = Array.isArray(p.services) ? p.services : Object.values(p.services ?? {});
      return {
        id: cid,
        name: p.type_name ?? "Каюта",
        text: paragraphs(p.type_description),
        price,
        oldPrice: def && price && def > price ? def : null,
        discount: Math.round(p.prices?.discount_percent ?? 0),
        services: [...new Set(services.map((x) => plain(x.name)).filter(Boolean))],
        photos: cabinPhotos.get(cid) ?? [],
      };
    })
    .filter((x) => x.price > 0)
    .sort((a, b) => a.price - b.price);

  const inc = lines(c?.includedInPrice?.items);
  const add = lines(c?.notIncludedInPrice?.items);
  const d = cab?.cruiseDues;
  const tech = s?.techSpecifications;

  return {
    ports,
    include: inc.length ? inc : paragraphs(c?.include),
    additional: add.length ? add : paragraphs(c?.additional),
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
        }
      : null,
    gallery: (c?.photos ?? []).map(photoUrl).filter((u): u is string => !!u),
    offers: (c?.sug ?? []).map((o) => ({ title: plain(o.title), text: paragraphs(o.descr) })).filter((o) => o.title && o.text.length),
    discounts: (c?.discounts ?? [])
      .map((x) => {
        const amounts = [...new Set((x.values ?? []).map((v) => v.amount).filter((a): a is number => typeof a === "number"))].sort((a, b) => a - b);
        return x.type?.name && amounts.length ? `${x.type.name}: ${amounts.length > 1 ? `${amounts[0]}–${amounts[amounts.length - 1]}` : amounts[0]}%` : "";
      })
      .filter(Boolean),
    docs: { pdf: c?.timetablePdf, doc: c?.timetableDoc, map: c?.map },
    capacity: c?.cabinCapacity?.total ? { total: c.cabinCapacity.total, free: c.cabinCapacity.free ?? 0 } : null,
    childAge: c?.childAge ?? null,
  };
}
