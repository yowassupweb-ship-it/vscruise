/* Фильтры выдачи ⇄ адресная строка. Один формат для сервера (SSR) и клиента (lightspeed). */

export type Filters = {
  from?: string; // ISO-дата «от»
  to?: string; // ISO-дата «до»
  daysMin?: number;
  daysMax?: number;
  priceMax?: number;
  city: number[];
  river: number[];
  ship: number[];
  point: number[];
  sort: "date" | "price" | "days";
  page: number;
  /** Вид круиза: пресет посадочной (в адрес не попадает). По умолчанию - речные. */
  sea?: boolean;
};

export const EMPTY: Filters = { city: [], river: [], ship: [], point: [], sort: "date", page: 1 };
export const PAGE_SIZE = 24;

export function filterError(f: Filters): string | null {
  if (f.from && f.to && f.from > f.to) return "Дата окончания периода должна быть не раньше даты начала.";
  if (f.daysMin != null && (f.daysMin < 1 || f.daysMin > 60)) return "Укажите длительность от 1 до 60 дней.";
  if (f.daysMax != null && (f.daysMax < 1 || f.daysMax > 60)) return "Укажите длительность от 1 до 60 дней.";
  if (f.daysMin != null && f.daysMax != null && f.daysMin > f.daysMax) return "Максимальная длительность должна быть не меньше минимальной.";
  if (f.priceMax != null && f.priceMax < 0) return "Цена не может быть отрицательной.";
  return null;
}

export type Params = Record<string, string | string[] | undefined>;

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
    city: ids(get("gorod")),
    river: ids(get("reka")),
    ship: ids(get("teplohod")),
    point: ids(get("port")),
    sort: sort === "price" || sort === "days" ? sort : "date",
    page: Math.max(1, num(get("page")) ?? 1),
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
  put("gorod", f.city, preset.city);
  put("reka", f.river, preset.river);
  put("teplohod", f.ship, preset.ship);
  put("port", f.point, preset.point);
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
    minFree: 1,
    sea: f.sea ?? false,
    city: f.city,
    river: f.river,
    ship: f.ship,
    point: f.point,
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
    sea: pick(f.sea, preset.sea),
    from: pick(f.from, preset.from),
    to: pick(f.to, preset.to),
    daysMin: pick(f.daysMin, preset.daysMin),
    daysMax: pick(f.daysMax, preset.daysMax),
    priceMax: pick(f.priceMax, preset.priceMax),
    city: f.city.length ? f.city : preset.city ?? [],
    river: f.river.length ? f.river : preset.river ?? [],
    ship: f.ship.length ? f.ship : preset.ship ?? [],
    point: f.point.length ? f.point : preset.point ?? [],
  };
}
