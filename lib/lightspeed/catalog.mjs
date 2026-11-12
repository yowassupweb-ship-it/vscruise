/* LIGHTSPEED CATALOG — колоночный каталог круизов, работает в Node (сборка) и в браузере.

   Данные — из Infoflot API (scripts/infoflot/fetch.mjs): настоящие даты, длительность,
   цена и свободные каюты. Корпсайтовый вариант хранил массив объектов и рассчитан
   на ~2000 туров; здесь 5–50+ тысяч заездов, поэтому:
   - колонки типизированных массивов вместо объектов (нет аллокации на запись);
   - словари городов, теплоходов, рек, портов — в записи только индекс;
   - реки и порты маршрута — CSR (offsets + плоский список);
   - шарды по кварталам даты отправления: фильтр по датам грузит только нужные;
   - фасетные счётчики одним проходом: у строки считается маска «какие условия
     не выполнены», и строка идёт в счётчик фасета k, если провалено не более k.

   Никакой сети, DOM и ФС: чистые функции. */

export const CATALOG_FORMAT = 2;

const EPOCH = Date.UTC(2020, 0, 1);
const DAY = 86_400_000;
/** 'YYYY-MM-DD' → число дней от 2020-01-01. */
export const toDay = (iso) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - EPOCH) / DAY);
export const fromDay = (n) => new Date(EPOCH + n * DAY).toISOString().slice(0, 10);

const quarterOf = (iso) => `${iso.slice(0, 4)}q${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;

function dictOf(rows, pick) {
  const map = new Map();
  for (const r of rows) for (const x of pick(r)) if (x && !map.has(x.id)) map.set(x.id, x);
  return map;
}

/* ---------- Сборка (генератор) ---------- */
export function buildCatalog(cruises) {
  const cities = new Map();
  const ships = new Map();
  const rivers = new Map();
  const points = new Map();
  for (const c of cruises) {
    if (c.cityId && !cities.has(c.cityId)) cities.set(c.cityId, { id: c.cityId, name: c.city });
    if (c.ship && !ships.has(c.ship.id)) ships.set(c.ship.id, { id: c.ship.id, name: c.ship.name, stars: c.ship.stars ?? 0, operator: c.ship.operator ?? '', photo: c.photo ?? '' });
    for (const r of c.rivers) if (!rivers.has(r.id)) rivers.set(r.id, r);
    for (const p of c.points) if (!points.has(p.id)) points.set(p.id, p);
  }
  const list = (m) => [...m.values()];
  const dict = { cities: list(cities), ships: list(ships), rivers: list(rivers), points: list(points) };
  const idx = {};
  for (const k of Object.keys(dict)) idx[k] = new Map(dict[k].map((x, i) => [x.id, i]));

  const groups = new Map();
  for (const c of [...cruises].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id))) {
    const q = quarterOf(c.start);
    if (!groups.has(q)) groups.set(q, []);
    groups.get(q).push(c);
  }

  const shards = {};
  const manifestShards = [];
  for (const [key, rows] of groups) {
    const rOff = [0];
    const rFlat = [];
    const pOff = [0];
    const pFlat = [];
    for (const c of rows) {
      for (const r of c.rivers) rFlat.push(idx.rivers.get(r.id));
      rOff.push(rFlat.length);
      for (const p of c.points) pFlat.push(idx.points.get(p.id));
      pOff.push(pFlat.length);
    }
    shards[key] = {
      v: CATALOG_FORMAT,
      key,
      last: toDay(rows[rows.length - 1].start),
      n: rows.length,
      id: rows.map((c) => c.id),
      start: rows.map((c) => toDay(c.start)),
      days: rows.map((c) => c.days || 0),
      price: rows.map((c) => c.price || 0),
      free: rows.map((c) => Math.min(c.freeCabins || 0, 65535)),
      single: rows.map((c) => (c.hasFreeSingle ? 1 : 0)),
      /* 1 - морской круиз (API type=sea), 0 - речной. */
      sea: rows.map((c) => (c.sea ? 1 : 0)),
      city: rows.map((c) => idx.cities.get(c.cityId) ?? 65535),
      ship: rows.map((c) => (c.ship ? idx.ships.get(c.ship.id) : 65535)),
      rOff, rFlat, pOff, pFlat,
      /* Текстовые колонки нужны только карточке выдачи. */
      route: rows.map((c) => c.route || ''),
      time: rows.map((c) => c.startTime || ''),
      discount: rows.map((c) => c.discount || 0),
    };
    manifestShards.push({ key, n: rows.length, from: rows[0].start, to: rows[rows.length - 1].start });
  }
  return { manifest: { v: CATALOG_FORMAT, generated: new Date().toISOString(), total: cruises.length, dict, shards: manifestShards }, shards };
}

/* ---------- Рантайм ---------- */
const F = { DATE: 1, DAYS: 2, PRICE: 4, CITY: 8, SHIP: 16, RIVER: 32, POINT: 64, FREE: 128 };
const FACETS = { city: F.CITY, ship: F.SHIP, river: F.RIVER, point: F.POINT };

export function createCatalog(manifest, shardData) {
  if (manifest?.v !== CATALOG_FORMAT) throw new Error(`LIGHTSPEED: версия каталога ${manifest?.v}, ожидается ${CATALOG_FORMAT}`);
  const { dict } = manifest;
  const shards = shardData.map((s) => ({
    ...s,
    idA: Int32Array.from(s.id), startA: Uint16Array.from(s.start), daysA: Uint8Array.from(s.days),
    priceA: Uint32Array.from(s.price), freeA: Uint16Array.from(s.free), cityA: Uint16Array.from(s.city),
    shipA: Uint16Array.from(s.ship), rOffA: Uint32Array.from(s.rOff), rFlatA: Uint16Array.from(s.rFlat),
    pOffA: Uint32Array.from(s.pOff), pFlatA: Uint16Array.from(s.pFlat),
    seaA: Uint8Array.from(s.sea ?? new Array(s.n).fill(0)),
  }));
  const total = shards.reduce((a, s) => a + s.n, 0);
  const setOf = (arr) => (arr && arr.length ? new Set(arr) : null);

  /** Маска невыполненных условий строки. */
  function failMask(s, i, q, sets) {
    let m = 0;
    const d = s.startA[i];
    if ((q.fromDay != null && d < q.fromDay) || (q.toDay != null && d > q.toDay)) m |= F.DATE;
    const n = s.daysA[i];
    if ((q.daysMin != null && n < q.daysMin) || (q.daysMax != null && n > q.daysMax)) m |= F.DAYS;
    const p = s.priceA[i];
    if ((q.priceMin != null && p < q.priceMin) || (q.priceMax != null && p > q.priceMax)) m |= F.PRICE;
    if (sets.city && !sets.city.has(dict.cities[s.cityA[i]]?.id)) m |= F.CITY;
    if (sets.ship && !sets.ship.has(dict.ships[s.shipA[i]]?.id)) m |= F.SHIP;
    if (sets.river) {
      let ok = false;
      for (let j = s.rOffA[i]; j < s.rOffA[i + 1]; j++) if (sets.river.has(dict.rivers[s.rFlatA[j]].id)) { ok = true; break; }
      if (!ok) m |= F.RIVER;
    }
    if (sets.point) {
      let ok = false;
      for (let j = s.pOffA[i]; j < s.pOffA[i + 1]; j++) if (sets.point.has(dict.points[s.pFlatA[j]].id)) { ok = true; break; }
      if (!ok) m |= F.POINT;
    }
    if (q.minFree != null && s.freeA[i] < q.minFree) m |= F.FREE;
    return m;
  }

  /**
   * query: { fromDay, toDay (ISO), daysMin, daysMax, priceMin, priceMax, minFree,
   *          city[], ship[], river[], point[] (id), sort: 'date'|'price'|'days', offset, limit }
   * Возвращает { count, items, facets: {city:{id:n}, ship, river, point}, price:{min,max} }
   */
  function search(query = {}) {
    const q = { ...query };
    if (typeof q.fromDay === 'string') q.fromDay = toDay(q.fromDay);
    if (typeof q.toDay === 'string') q.toDay = toDay(q.toDay);
    const sets = { city: setOf(q.city), ship: setOf(q.ship), river: setOf(q.river), point: setOf(q.point) };
    const facets = { city: {}, ship: {}, river: {}, point: {} };
    const hits = [];
    let pmin = Infinity;
    let pmax = 0;

    for (let si = 0; si < shards.length; si++) {
      const s = shards[si];
      /* Шард целиком за пределами дат: пропускаем без прохода. Для счётчиков
         фасетов это верно, так как условие даты — общее для всех. */
      if (q.fromDay != null && s.last < q.fromDay) continue;
      for (let i = 0; i < s.n; i++) {
        /* Вид круиза - жёсткое условие: чужие заезды не попадают ни в результат, ни в счётчики фасетов. */
        if (q.sea != null && (s.seaA[i] === 1) !== q.sea) continue;
        const m = failMask(s, i, q, sets);
        if (m === 0) {
          hits.push((si << 20) | i);
          const p = s.priceA[i];
          if (p > 0) { if (p < pmin) pmin = p; if (p > pmax) pmax = p; }
        }
        /* Фасеты: строка считается в фасет k, если провалено не более условия k. */
        if ((m & ~F.CITY) === 0) { const c = dict.cities[s.cityA[i]]?.id; if (c != null) facets.city[c] = (facets.city[c] || 0) + 1; }
        if ((m & ~F.SHIP) === 0) { const c = dict.ships[s.shipA[i]]?.id; if (c != null) facets.ship[c] = (facets.ship[c] || 0) + 1; }
        if ((m & ~F.RIVER) === 0) for (let j = s.rOffA[i]; j < s.rOffA[i + 1]; j++) { const c = dict.rivers[s.rFlatA[j]].id; facets.river[c] = (facets.river[c] || 0) + 1; }
        if ((m & ~F.POINT) === 0) for (let j = s.pOffA[i]; j < s.pOffA[i + 1]; j++) { const c = dict.points[s.pFlatA[j]].id; facets.point[c] = (facets.point[c] || 0) + 1; }
      }
    }

    const key = (h) => { const s = shards[h >> 20]; const i = h & 0xfffff; return [s, i]; };
    if (q.sort === 'price') hits.sort((a, b) => { const [sa, ia] = key(a); const [sb, ib] = key(b); return sa.priceA[ia] - sb.priceA[ib] || sa.startA[ia] - sb.startA[ib]; });
    else if (q.sort === 'days') hits.sort((a, b) => { const [sa, ia] = key(a); const [sb, ib] = key(b); return sa.daysA[ia] - sb.daysA[ib] || sa.startA[ia] - sb.startA[ib]; });
    /* По умолчанию порядок уже по дате: шарды отсортированы и идут по кварталам. */

    const offset = q.offset ?? 0;
    const limit = q.limit ?? 20;
    const items = hits.slice(offset, offset + limit).map((h) => {
      const [s, i] = key(h);
      const ship = dict.ships[s.shipA[i]];
      return {
        id: s.idA[i], start: fromDay(s.startA[i]), time: s.time[i], days: s.daysA[i], price: s.priceA[i],
        free: s.freeA[i], singleFree: !!s.single[i], discount: s.discount[i], sea: s.seaA[i] === 1,
        city: dict.cities[s.cityA[i]]?.name, ship: ship && { id: ship.id, name: ship.name, stars: ship.stars, operator: ship.operator },
        rivers: Array.from(s.rFlatA.subarray(s.rOffA[i], s.rOffA[i + 1]), (x) => dict.rivers[x].name),
        route: s.route[i],
      };
    });
    return { count: hits.length, items, facets, price: pmax ? { min: pmin, max: pmax } : null };
  }

  /** Заезд по id (карточка круиза, sitemap): линейный проход по шардам, их единицы тысяч. */
  function get(id) {
    for (const s of shards) {
      const i = s.idA.indexOf(id);
      if (i < 0) continue;
      const ship = dict.ships[s.shipA[i]];
      return {
        id, start: fromDay(s.startA[i]), time: s.time[i], days: s.daysA[i], price: s.priceA[i],
        free: s.freeA[i], singleFree: !!s.single[i], discount: s.discount[i], sea: s.seaA[i] === 1,
        city: dict.cities[s.cityA[i]]?.name, ship: ship && { id: ship.id, name: ship.name, stars: ship.stars, operator: ship.operator, photo: ship.photo },
        rivers: Array.from(s.rFlatA.subarray(s.rOffA[i], s.rOffA[i + 1]), (x) => dict.rivers[x].name),
        points: Array.from(s.pFlatA.subarray(s.pOffA[i], s.pOffA[i + 1]), (x) => dict.points[x].name),
        route: s.route[i],
      };
    }
    return null;
  }

  /** Все заезды (id, дата) — для sitemap. */
  function all() {
    const out = [];
    for (const s of shards) for (let i = 0; i < s.n; i++) out.push({ id: s.idA[i], start: fromDay(s.startA[i]) });
    return out;
  }

  return { search, get, all, total, dict };
}
