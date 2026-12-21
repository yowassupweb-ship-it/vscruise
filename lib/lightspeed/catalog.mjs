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

import { stripOuterQuotes } from '../cruises/quotes.mjs';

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

/* Название программы («Байкальская экспедиция») есть примерно у трети круизов. Чистим: номер варианта в конце («– 1»),
   прямые кавычки в «ёлочки», «!» и точку в конце, пробелы по краям. Одинаковые программы иначе выглядели бы по-разному. */
export function cleanTitle(v) {
  const t = String(v ?? '')
    .replace(/\s+[–—-]\s*\d+\s*$/u, '')
    .replace(/"([^"]*)"/g, '«$1»')
    .replace(/[!.\s]+$/u, '')
    .trim();
  return stripOuterQuotes(t) || null;
}

const operatorId = (name) => {
  const value = `operator:${String(name || '').trim().toLocaleLowerCase('ru')}`;
  let h = 2166136261;
  for (const ch of value) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2147483647 || 1;
};

/* ---------- Сборка (генератор) ---------- */
export function buildCatalog(cruises) {
  const cities = new Map();
  const ships = new Map();
  const rivers = new Map();
  const points = new Map();
  const operators = new Map();
  for (const c of cruises) {
    if (c.cityId && !cities.has(c.cityId)) cities.set(c.cityId, { id: c.cityId, name: c.city, ...(c.cityCountry ? { country: c.cityCountry } : {}) });
    if (c.ship && !ships.has(c.ship.id)) ships.set(c.ship.id, { id: c.ship.id, name: c.ship.name, stars: c.ship.stars ?? 0, operator: c.ship.operator ?? '', photo: c.photo ?? '' });
    const opName = String(c.ship?.operator || '').trim();
    if (opName) {
      const oid = operatorId(opName);
      if (!operators.has(oid)) operators.set(oid, { id: oid, name: opName });
    }
    for (const r of c.rivers) if (!rivers.has(r.id)) rivers.set(r.id, r);
    for (const p of c.points) if (!points.has(p.id)) points.set(p.id, p);
  }
  const list = (m) => [...m.values()];
  const promotions = dictOf(cruises, (c) => c.promotions ?? []);
  const dict = { cities: list(cities), ships: list(ships), rivers: list(rivers), points: list(points), promotions: list(promotions), operators: list(operators) };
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
      /* Название программы (у трети круизов), пустая строка — нет. */
      title: rows.map((c) => cleanTitle(c.title) || ''),
      time: rows.map((c) => c.startTime || ''),
      discount: rows.map((c) => c.discount || 0),
      promo: rows.map((c) => [...new Set((c.promotions ?? []).map((offer) => idx.promotions.get(offer.id)))]),
      op: rows.map((c) => (c.ship?.operator ? idx.operators.get(operatorId(c.ship.operator)) ?? 65535 : 65535)),
      provider: rows.some((c) => c.provider) ? rows.map((c) => (c.provider === 'lavoyage' ? 1 : 0)) : null,
    };
    manifestShards.push({ key, n: rows.length, from: rows[0].start, to: rows[rows.length - 1].start });
  }
  return { manifest: { v: CATALOG_FORMAT, generated: new Date().toISOString(), total: cruises.length, dict, shards: manifestShards }, shards };
}

/* ---------- Рантайм ---------- */
const F = { DATE: 1, DAYS: 2, PRICE: 4, CITY: 8, SHIP: 16, RIVER: 32, POINT: 64, FREE: 128, TEXT: 256, PROMOTION: 512, OPERATOR: 1024 };
/* Текст для поиска по подстроке: регистр и «ё» не важны. */
const norm = (v) => String(v ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
const FACETS = { city: F.CITY, ship: F.SHIP, river: F.RIVER, point: F.POINT, operator: F.OPERATOR };

export function createCatalog(manifest, shardData) {
  if (manifest?.v !== CATALOG_FORMAT) throw new Error(`LIGHTSPEED: версия каталога ${manifest?.v}, ожидается ${CATALOG_FORMAT}`);
  const { dict } = manifest;
  const promoDict = dict.promotions ?? [];
  const isActive = (offer, date) => !date || !offer.until || offer.until >= date;
  const promotionsAt = (s, i, date) => (s.promo?.[i] ?? []).map((index) => promoDict[index]).filter((offer) => isActive(offer, date));
  const shards = shardData.map((s) => ({
    ...s,
    idA: Int32Array.from(s.id), startA: Uint16Array.from(s.start), daysA: Uint8Array.from(s.days),
    priceA: Uint32Array.from(s.price), freeA: Uint16Array.from(s.free), cityA: Uint16Array.from(s.city),
    shipA: Uint16Array.from(s.ship), rOffA: Uint32Array.from(s.rOff), rFlatA: Uint16Array.from(s.rFlat),
    pOffA: Uint32Array.from(s.pOff), pFlatA: Uint16Array.from(s.pFlat),
    seaA: Uint8Array.from(s.sea ?? new Array(s.n).fill(0)),
  }));
  const total = shards.reduce((a, s) => a + s.n, 0);
  /* Фильтры колонок таблицы: подстрока в маршруте (routeText) и в названии судна (shipText). Нормализуем один раз. */
  for (const s of shards) s.routeN = s.route.map(norm);
  const shipN = dict.ships.map((x) => norm(x.name));
  const prep = (q) => {
    if (typeof q.fromDay === 'string') q.fromDay = toDay(q.fromDay);
    if (typeof q.toDay === 'string') q.toDay = toDay(q.toDay);
    q.routeText = norm(q.routeText) || null;
    q.shipText = norm(q.shipText) || null;
    return q;
  };
  const setOf = (arr) => (arr && arr.length ? new Set(arr) : null);
  const setsOf = (q) => ({
    city: setOf(q.city), ship: setOf(q.ship), river: setOf(q.river), point: setOf(q.point), promotion: setOf(q.promotion), operator: setOf(q.operator),
  });

  /* Группа заездов: то же судно, тот же маршрут и та же длительность, отличаются только даты и цены.
     Номер группы считаем один раз на строку: выдача склеивает такие заезды в одну карточку (search({ group: true })). */
  const groupIds = new Map();
  for (const s of shards) {
    s.grpA = new Uint32Array(s.n);
    for (let i = 0; i < s.n; i++) {
      const key = `${s.shipA[i]}|${s.daysA[i]}|${s.seaA[i]}|${s.route[i]}`;
      let g = groupIds.get(key);
      if (g === undefined) { g = groupIds.size; groupIds.set(key, g); }
      s.grpA[i] = g;
    }
  }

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
    if (sets.operator && !sets.operator.has(dict.operators?.[s.op?.[i]]?.id)) m |= F.OPERATOR;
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
    if (q.routeText && !s.routeN[i].includes(q.routeText)) m |= F.TEXT;
    if (q.shipText && !shipN[s.shipA[i]]?.includes(q.shipText)) m |= F.TEXT;
    if (sets.promotion && !(s.promo?.[i] ?? []).some((index) => {
      const offer = promoDict[index];
      return sets.promotion.has(offer.id) && isActive(offer, q.promotionDate);
    })) m |= F.PROMOTION;
    return m;
  }

  /**
   * query: { fromDay, toDay (ISO), daysMin, daysMax, priceMin, priceMax, minFree, routeText, shipText (подстрока),
   *          city[], ship[], river[], point[], promotion[] (id), promotionDate (ISO),
   *          sort: 'date'|'price'|'price-desc'|'days'|'days-desc'|'discount', offset, limit }
   * Возвращает { count, items, facets: {city:{id:n}, ship, river, point}, price:{min,max} }
   */
  /* Один запрос страницы просит поиск с одними и теми же аргументами несколько раз (выдача, метаданные, базовый счётчик,
     «ближайший», справочник), а в браузере человек листает страницы и возвращается к прежним условиям. Результат зависит
     только от запроса и неизменного каталога, поэтому держим последние ответы. Вызывающие результат не меняют. */
  const memo = new Map();
  const MEMO_MAX = 160;
  function search(query = {}) {
    const key = JSON.stringify(query);
    const hit = memo.get(key);
    if (hit) return hit;
    const result = searchUncached(query);
    if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value);
    memo.set(key, result);
    return result;
  }

  function searchUncached(query = {}) {
    const q = prep({ ...query });
    const sets = setsOf(q);
    const facets = { city: {}, ship: {}, river: {}, point: {}, operator: {} };
    const promotionIds = q.promotionFacets ? new Set() : null;
    const hits = [];
    let pmin = Infinity;
    let pmax = 0;
    /* group: счётчики фасетов считают карточки (группы), а не заезды: «Теплоход X (33)» не должно давать одну карточку. */
    const grouped = !!q.group;
    const seen = { city: new Set(), ship: new Set(), river: new Set(), point: new Set(), operator: new Set() };
    const bump = (f, id, g) => {
      if (grouped) { const k = id * 1048576 + g; if (seen[f].has(k)) return; seen[f].add(k); }
      facets[f][id] = (facets[f][id] || 0) + 1;
    };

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
        const g = s.grpA[i];
        if ((m & ~F.CITY) === 0) { const c = dict.cities[s.cityA[i]]?.id; if (c != null) bump('city', c, g); }
        if ((m & ~F.SHIP) === 0) { const c = dict.ships[s.shipA[i]]?.id; if (c != null) bump('ship', c, g); }
        if ((m & ~F.OPERATOR) === 0) { const c = dict.operators?.[s.op?.[i]]?.id; if (c != null) bump('operator', c, g); }
        if ((m & ~F.RIVER) === 0) for (let j = s.rOffA[i]; j < s.rOffA[i + 1]; j++) bump('river', dict.rivers[s.rFlatA[j]].id, g);
        if ((m & ~F.POINT) === 0) for (let j = s.pOffA[i]; j < s.pOffA[i + 1]; j++) bump('point', dict.points[s.pFlatA[j]].id, g);
        if (promotionIds && (m & ~F.PROMOTION) === 0) {
          for (const index of s.promo?.[i] ?? []) {
            const offer = promoDict[index];
            if (isActive(offer, q.promotionDate)) promotionIds.add(offer.id);
          }
        }
      }
    }

    const key = (h) => { const s = shards[h >> 20]; const i = h & 0xfffff; return [s, i]; };
    /* Сортировки: поле и направление; при равенстве раньше идёт более ранний заезд. Скидка: больше выше, заезды без скидки в конце. */
    const SORTS = {
      price: (s, i) => s.priceA[i],
      'price-desc': (s, i) => -s.priceA[i],
      days: (s, i) => s.daysA[i],
      'days-desc': (s, i) => -s.daysA[i],
      discount: (s, i) => -(s.discount[i] || 0),
    };
    const by = SORTS[q.sort];
    if (by) hits.sort((a, b) => { const [sa, ia] = key(a); const [sb, ib] = key(b); return by(sa, ia) - by(sb, ib) || sa.startA[ia] - sb.startA[ib]; });
    /* По умолчанию порядок уже по дате: шарды отсортированы и идут по кварталам. */

    /* Склейка: карточка группы стоит на месте первого заезда группы в выбранной сортировке
       (по дате - ближайший, по цене - самый дешёвый, по длительности - ближайший). Её ведёт на этот заезд. */
    let lead = hits;
    const info = new Map();
    if (grouped) {
      lead = [];
      for (const h of hits) {
        const [s, i] = key(h);
        const g = s.grpA[i];
        const p = s.priceA[i];
        const d = s.startA[i];
        const e = info.get(g);
        if (!e) { info.set(g, { n: 1, min: p > 0 ? p : 0, last: d, members: [h] }); lead.push(h); continue; }
        e.n++;
        e.members.push(h);
        if (p > 0 && (!e.min || p < e.min)) e.min = p;
        if (d > e.last) e.last = d;
      }
    }

    /* «Сначала дороже» по склеенным карточкам: карточка показывает «от» (минимум группы), поэтому и порядок — по минимуму
       группы. Иначе группа вставала по самому дорогому заезду и нарушала видимый порядок цен. */
    if (grouped && q.sort === 'price-desc') {
      const minOf = (h) => { const [s, i] = key(h); return info.get(s.grpA[i]).min; };
      lead.sort((a, b) => minOf(b) - minOf(a));
    }

    const offset = q.offset ?? 0;
    const limit = q.limit ?? 20;
    const items = lead.slice(offset, offset + limit).map((h) => {
      const [s, i] = key(h);
      const ship = dict.ships[s.shipA[i]];
      const group = grouped ? info.get(s.grpA[i]) : null;
      return {
        id: s.idA[i], start: fromDay(s.startA[i]), time: s.time[i], days: s.daysA[i], price: group?.min || s.priceA[i],
        free: s.freeA[i], singleFree: !!s.single[i], discount: s.discount[i], sea: s.seaA[i] === 1,
        promotions: promotionsAt(s, i, q.promotionDate),
        ...(s.provider ? { provider: s.provider[i] === 1 ? 'lavoyage' : 'infoflot' } : {}),
        city: dict.cities[s.cityA[i]]?.name, ship: ship && { id: ship.id, name: ship.name, stars: ship.stars, operator: ship.operator },
        rivers: Array.from(s.rFlatA.subarray(s.rOffA[i], s.rOffA[i + 1]), (x) => dict.rivers[x].name),
        route: s.route[i],
        title: stripOuterQuotes(s.title?.[i] ?? '') || undefined,
        ...(group && group.n > 1 ? {
          dates: group.n, lastStart: fromDay(group.last),
          /* Все заезды группы по дате (для списка при наведении на «+N»): id, дата, цена. До 12, остальные числом. */
          alt: group.members.map((m) => { const [ms, mi] = key(m); return { id: ms.idA[mi], start: fromDay(ms.startA[mi]), price: ms.priceA[mi] }; })
            .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)).slice(0, 12),
        } : {}),
      };
    });
    return { count: lead.length, items, facets, price: pmax ? { min: pmin, max: pmax } : null,
      ...(promotionIds ? { promotionIds: [...promotionIds] } : {}),
    };
  }

  /** Заезды по датам при всех условиях, кроме выбора дат: { 'YYYY-MM-DD': { count, min } }. Для календаря. */
  function days(query = {}) {
    const q = prep({ ...query, toDay: undefined });
    const sets = setsOf(q);
    const out = {};
    for (const s of shards) {
      if (q.fromDay != null && s.last < q.fromDay) continue;
      for (let i = 0; i < s.n; i++) {
        if (q.sea != null && (s.seaA[i] === 1) !== q.sea) continue;
        if (failMask(s, i, q, sets) !== 0) continue;
        const d = fromDay(s.startA[i]);
        const e = out[d] || (out[d] = { count: 0, min: 0 });
        e.count++;
        const p = s.priceA[i];
        if (p > 0 && (!e.min || p < e.min)) e.min = p;
      }
    }
    return out;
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
        promotions: promotionsAt(s, i),
        ...(s.provider ? { provider: s.provider[i] === 1 ? 'lavoyage' : 'infoflot' } : {}),
        city: dict.cities[s.cityA[i]]?.name, ship: ship && { id: ship.id, name: ship.name, stars: ship.stars, operator: ship.operator, photo: ship.photo },
        rivers: Array.from(s.rFlatA.subarray(s.rOffA[i], s.rOffA[i + 1]), (x) => dict.rivers[x].name),
        points: Array.from(s.pFlatA.subarray(s.pOffA[i], s.pOffA[i + 1]), (x) => dict.points[x].name),
        route: s.route[i],
        title: stripOuterQuotes(s.title?.[i] ?? '') || undefined,
      };
    }
    return null;
  }

  /** Все заезды (id, дата, обложка судна) — для sitemap. */
  function all() {
    const out = [];
    for (const s of shards) for (let i = 0; i < s.n; i++) out.push({
      id: s.idA[i], start: fromDay(s.startA[i]), photo: dict.ships[s.shipA[i]]?.photo,
    });
    return out;
  }

  return { search, days, get, all, total, dict };
}
