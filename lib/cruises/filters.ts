/* Фильтры выдачи ⇄ адресная строка. Один формат для сервера (SSR) и клиента (lightspeed). */
import { promotionDate } from "./promotions";

export type Filters = {
  from?: string; // ISO-дата «от»
  to?: string; // ISO-дата «до»
  daysMin?: number;
  daysMax?: number;
  priceMax?: number;
  /** Фильтры колонок таблицы: подстрока в маршруте и в названии судна. */
  routeText?: string;
  shipText?: string;
  city: number[];
  river: number[];
  ship: number[];
  point: number[];
  operator: number[];
  promotion?: number[];
  sort: Sort;
  page: number;
  /** Вид круиза: по умолчанию речные, true — морские, null — оба вида. */
  sea?: boolean | null;
};

/** Сортировки выдачи (значения те же, что понимает lightspeed: lib/lightspeed/catalog.mjs). */
export const SORTS = [
  { value: "date", label: "По дате отправления" },
  { value: "price", label: "Сначала дешевле" },
  { value: "price-desc", label: "Сначала дороже" },
  { value: "days", label: "Сначала короткие" },
  { value: "days-desc", label: "Сначала длинные" },
  { value: "discount", label: "С большей скидкой" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];
const isSort = (v: string | undefined): v is Sort => SORTS.some((s) => s.value === v);

export const EMPTY: Filters = { city: [], river: [], ship: [], point: [], operator: [], promotion: [], sort: "date", page: 1 };
export const PAGE_SIZE = 24;
export const MIN_CRUISE_DAYS = 1;
export const MAX_CRUISE_DAYS = 60;
export const CATALOG_QUERY_PARAMS = ["ot", "do", "dn_ot", "dn_do", "cena_do", "marshrut", "sudno", "gorod", "reka", "teplohod", "port", "operator", "akciya", "sort", "q", "view"];

export function filterError(f: Filters): string | null {
  if (f.from && f.to && f.from > f.to) return "Дата окончания периода должна быть не раньше даты начала.";
  if ([f.daysMin, f.daysMax].some((days) => days != null && (days < MIN_CRUISE_DAYS || days > MAX_CRUISE_DAYS))) {
    return `Укажите длительность от ${MIN_CRUISE_DAYS} до ${MAX_CRUISE_DAYS} дней.`;
  }
  if (f.daysMin != null && f.daysMax != null && f.daysMin > f.daysMax) return "Максимальная длительность должна быть не меньше минимальной.";
  if (f.priceMax != null && f.priceMax < 0) return "Цена не может быть отрицательной.";
  return null;
}

export type Params = Record<string, string | string[] | undefined>;

export type CatalogView = "grid" | "list" | "table";

/* «compact» был третьим видом до таблицы: старые ссылки открывают таблицу. */
export function catalogView(value: Params[string] | null): CatalogView {
  return value === "list" ? "list" : value === "table" || value === "compact" ? "table" : "grid";
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const num = (v: string | undefined) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n >= 0 ? n : undefined;
};
const ids = (v: string | undefined) => (v ? v.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0) : []);
const iso = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export function fromParams(p: Params | URLSearchParams): Filters {
  const get = (k: string) => (p instanceof URLSearchParams ? p.get(k) ?? undefined : first(p[k]));
  const sort = get("sort");
  return {
    from: iso(get("ot")),
    to: iso(get("do")),
    daysMin: num(get("dn_ot")),
    daysMax: num(get("dn_do")),
    priceMax: num(get("cena_do")),
    routeText: (get("marshrut") ?? get("q"))?.trim() || undefined,
    shipText: get("sudno")?.trim() || undefined,
    city: ids(get("gorod")),
    river: ids(get("reka")),
    ship: ids(get("teplohod")),
    point: ids(get("port")),
    operator: ids(get("operator")),
    promotion: ids(get("akciya")),
    sort: isSort(sort) ? sort : "date",
    page: Math.max(1, Math.floor(num(get("page")) ?? 1)),
  };
}

/** Только то, что отличается от пресета посадочной. Страница — отдельно: она не фильтр. */
export function toParams(f: Filters, preset: Partial<Filters> = {}): URLSearchParams {
  const q = new URLSearchParams();
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const put = (k: string, v: unknown, pv: unknown) => {
    if (v == null || v === "" || (Array.isArray(v) && !v.length) || same(v, pv)) return;
    q.set(k, Array.isArray(v) ? v.join(",") : String(v));
  };
  put("ot", f.from, preset.from);
  put("do", f.to, preset.to);
  put("dn_ot", f.daysMin, preset.daysMin);
  put("dn_do", f.daysMax, preset.daysMax);
  put("cena_do", f.priceMax, preset.priceMax);
  put("marshrut", f.routeText, preset.routeText);
  put("sudno", f.shipText, preset.shipText);
  put("gorod", f.city, preset.city);
  put("reka", f.river, preset.river);
  put("teplohod", f.ship, preset.ship);
  put("port", f.point, preset.point);
  put("operator", f.operator, preset.operator);
  put("akciya", f.promotion, preset.promotion);
  if (f.sort !== "date") q.set("sort", f.sort);
  return q;
}

/** Фильтры → запрос каталога (lightspeed). */
export function toQuery(f: Filters, today: string) {
  return {
    fromDay: f.from && f.from > today ? f.from : today,
    toDay: f.to,
    daysMin: f.daysMin,
    daysMax: f.daysMax,
    priceMax: f.priceMax,
    routeText: f.routeText,
    shipText: f.shipText,
    minFree: 1,
    sea: f.sea === null ? undefined : f.sea ?? false,
    city: f.city,
    river: f.river,
    ship: f.ship,
    point: f.point,
    operator: f.operator,
    promotion: f.promotion,
    promotionDate: promotionDate(),
    sort: f.sort,
    offset: (f.page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
}

/** Применить пресет посадочной под пользовательские фильтры: пресет — нижняя граница, фильтры уточняют. */
export function withPreset(f: Filters, preset: Partial<Filters>): Filters {
  const pick = <T,>(a: T | undefined, b: T | undefined) => a ?? b;
  return {
    ...f,
    sea: f.sea === undefined ? preset.sea : f.sea,
    from: pick(f.from, preset.from),
    to: pick(f.to, preset.to),
    daysMin: pick(f.daysMin, preset.daysMin),
    daysMax: pick(f.daysMax, preset.daysMax),
    priceMax: pick(f.priceMax, preset.priceMax),
    city: f.city.length ? f.city : preset.city ?? [],
    river: f.river.length ? f.river : preset.river ?? [],
    ship: f.ship.length ? f.ship : preset.ship ?? [],
    point: f.point.length ? f.point : preset.point ?? [],
    operator: f.operator.length ? f.operator : preset.operator ?? [],
  };
}
