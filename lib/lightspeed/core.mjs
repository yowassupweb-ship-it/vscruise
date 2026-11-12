/* LIGHTSPEED — поисковое ядро подсказок.

   Один и тот же модуль работает и в генераторе (scripts/lightspeed/build.mjs,
   Node), и в браузере (lib/lightspeed/client.ts). Это не удобство, а
   требование корректности: ключи индекса строятся функциями отсюда, и
   ищутся тоже ими. Разъедься нормализация в двух копиях — индекс начнёт
   молча не находить то, что в нём лежит, без единой ошибки в консоли.
   Поэтому здесь .mjs, а не .ts: Node импортирует напрямую, а TypeScript
   подхватывает благодаря allowJs в tsconfig.

   Никаких обращений к сети, DOM и файловой системе — только чистые
   функции над данными.

   ---------- Что здесь за алгоритм ----------

   Было: на каждое нажатие клавиши перебирались все 1047 подсказок, и у
   КАЖДОЙ вызывались toLocaleLowerCase, replace и split регуляркой.
   Полторы тысячи разборов строк на букву — работа, которую можно
   выполнить один раз заранее.

   Стало: все начала слов нормализованы генератором и сложены в один
   отсортированный массив. Поиск по префиксу на отсортированном массиве —
   это два двоичных поиска (нижняя и верхняя граница) плюс срез между
   ними. Вместо 1047 разборов строк — около 11 сравнений уже готовых
   строк.

   Почему не префиксное дерево (trie): на нашем объёме оно проигрывает.
   Trie выигрывает асимптотически, но платит разыменованием указателей на
   каждый символ и кучей мелких объектов, которые сборщик мусора не
   любит. Отсортированный массив строк лежит в памяти сплошняком, дружит
   с кэшем процессора и сериализуется в JSON без потерь структуры —
   trie пришлось бы собирать из плоского вида при каждой загрузке. */

/** Версия формата индекса. Рантайм отказывается читать чужую версию —
    лучше явная ошибка, чем тихий разбор мусора. */
const LS_FORMAT = 1;

/** Коды подсказок. Числа, а не строки: в индексе их 1047 штук, и
    хранить «направление» текстом — 12 лишних байт на каждую. */
export const HINT = { CITY: 0, SHIP: 1, RIVER: 2, POINT: 3 };

export const HINT_LABEL = ["город отправления", "теплоход", "река", "порт на маршруте"];

/* ё и е — одна буква для пользователя и для источников данных: словарь
   пишет «Вышний Волочек», индекс направлений — «Вышний Волочёк». Без
   сведения к одной форме это два разных ключа и задвоенная подсказка.
   Правило перенесено из lib/tours.ts (normalizeRu) без изменений. */
function normalize(s) {
  return String(s || "")
    .toLocaleLowerCase("ru-RU")
    .replace(/ё/g, "е");
}

/* Разбиение на слова ровно то же, что в старом matchesWordStart: всё,
   что не буква и не цифра, — разделитель. «Нижний Новгород» даёт два
   ключа, поэтому запрос «нов» находит его так же, как «ниж». */
const SEPARATORS = /[^a-zа-я0-9]+/;

/* Запрос тоже разбирается на слова. Раньше запрос брался целиком, и
   «нижний нов» не находило ничего: слова «нижний нов» в названии нет, а
   правило требовало, чтобы ОДНО слово начиналось с ЦЕЛОГО запроса. По
   той же причине «санкт-петербур» давало ноль, тогда как полное
   «санкт-петербург» — 63 тура: дефис разбивает название на два слова,
   и ни одно из них не начинается со всей строки.

   Теперь совпадение требуется для КАЖДОГО слова запроса, и каждое может
   совпасть со своим словом названия. «нижний нов» → «Нижний Новгород»,
   «санкт пет» → «Санкт-Петербург». */
function queryTokens(query) {
  return normalize(query).split(SEPARATORS).filter(Boolean);
}

/** Начала слов, по которым подсказка должна находиться. */
function wordStarts(label) {
  const norm = normalize(label);
  const words = norm.split(SEPARATORS).filter(Boolean);
  /* Дубли внутри одной подсказки убираем сразу: «Ростов Великий Ростов»
     не должен занимать в индексе три строки вместо двух. */
  return [...new Set(words)];
}

/* ---------- Сборка индекса (вызывается генератором) ----------

   items: [{ label, hint, id, rank }]
     label — то, что видит пользователь, в исходном регистре
     hint  — код из HINT
     id    — идентификатор города для гашения по фасетам, иначе null
     rank  — число туров; определяет порядок подсказок и обрезку хвоста */
export function buildIndex(items, meta = {}) {
  /* Отбрасываем пустые и схлопываем дубликаты по нормализованному
     названию. Порядок источников задаёт приоритет: город с id должен
     победить одноимённое направление без id, иначе потеряется живой
     счётчик туров. Тот же принцип, что в старом loadSuggestions. */
  const seen = new Map();
  for (const item of items) {
    if (!item?.label) continue;
    const key = normalize(item.label);
    if (!key || seen.has(key)) continue;
    seen.set(key, item);
  }

  const kept = [...seen.values()];

  /* Плоские параллельные массивы вместо массива объектов: 1047 объектов
     — это 1047 аллокаций при разборе JSON и заметно больший файл.
     Параллельные массивы разбираются как три компактных списка. */
  const labels = kept.map((i) => i.label);
  const hints = kept.map((i) => i.hint);
  const ids = kept.map((i) => i.id ?? 0);
  const ranks = kept.map((i) => i.rank || 0);

  /* Ключи: по одной записи на каждое начало слова каждой подсказки.
     Сортировка — обычная лексикографическая по нормализованной строке,
     именно она делает возможным двоичный поиск. Сравниваем через <,
     а не localeCompare: локальное сравнение медленнее и, главное, даёт
     порядок, несовместимый с посимвольным startsWith — двоичный поиск
     по нему сломался бы на границах. */
  const pairs = [];
  kept.forEach((item, index) => {
    for (const key of wordStarts(item.label)) pairs.push([key, index]);
  });
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));

  return {
    v: LS_FORMAT,
    generated: meta.generated || new Date().toISOString(),
    total: meta.total || 0,
    price: meta.price || null,
    labels,
    hints,
    ids,
    ranks,
    /* Ключи одной строкой через \n, а не массивом строк: в JSON каждый
       элемент массива несёт кавычки и запятую — на 1800 ключей это
       около 5 КБ чистой пунктуации. Разбирается одним split. */
    keys: pairs.map((p) => p[0]).join("\n"),
    owners: pairs.map((p) => p[1]),
  };
}

/* ---------- Поиск (вызывается в браузере) ---------- */

/** Нижняя граница: первый индекс, где key >= q. Классический двоичный
    поиск; на 1800 ключах это 11 сравнений вместо 1047 разборов строк. */
function lowerBound(keys, q) {
  let lo = 0;
  let hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid] < q) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function createSearcher(index) {
  if (!index || index.v !== LS_FORMAT) {
    throw new Error(`LIGHTSPEED: несовместимая версия индекса (${index?.v}), ожидается ${LS_FORMAT}`);
  }

  const keys = index.keys ? index.keys.split("\n") : [];
  const { labels, hints, ids, ranks, owners } = index;

  /* Отметки «эту подсказку уже добавили» — одна подсказка находится по
     нескольким словам сразу («нов» и «ниж» ведут в Нижний Новгород).
     Вместо нового Set на каждое нажатие клавиши держим один массив и
     метим номером запроса: обнулять ничего не нужно, а значит нет ни
     аллокации, ни работы для сборщика мусора на горячем пути. */
  const stamps = new Int32Array(labels.length);
  let generation = 0;

  /* Порядок по умолчанию (пустой запрос) считаем один раз: география по
     убыванию числа туров. Раньше это был filter+slice на каждый показ
     пустого списка.

     Только города и страны — ровно как isGeo в старом SearchBar.
     Направления и гиды в пустой список не попадают: у направления нет
     id, а значит нет и гашения по фасетам, и в пустом списке оно
     показывалось бы даже когда туров по нему нет. */
  const geoByRank = labels
    .map((_, i) => i)
    .filter((i) => hints[i] === HINT.CITY || hints[i] === HINT.RIVER)
    .sort((a, b) => ranks[b] - ranks[a]);

  function item(i) {
    return {
      label: labels[i],
      hint: HINT_LABEL[hints[i]],
      id: ids[i] ? String(ids[i]) : undefined,
      rank: ranks[i],
    };
  }

  /**
   * @param {string} query   текст из поля ввода
   * @param {object} [opts]
   * @param {number} [opts.limit]     сколько подсказок вернуть
   * @param {(id: string|undefined, hint: number) => boolean} [opts.accept]
   *        фильтр доступности: гашение городов с нулём туров по фасетам
   */
  function search(query, opts = {}) {
    const limit = opts.limit ?? 20;
    const accept = opts.accept;
    const tokens = queryTokens(query);

    const out = [];

    if (!tokens.length) {
      for (const i of geoByRank) {
        if (accept && !accept(ids[i] ? String(ids[i]) : undefined, hints[i])) continue;
        out.push(item(i));
        if (out.length >= limit) break;
      }
      return out;
    }

    /* Двоичным поиском идём по САМОМУ ДЛИННОМУ слову запроса: чем длиннее
       префикс, тем уже диапазон и тем меньше кандидатов останется на
       проверку остальными словами. Для однословного запроса это ровно
       прежнее поведение. */
    const seek = tokens.reduce((a, b) => (b.length > a.length ? b : a));
    const rest = tokens.filter((t) => t !== seek);

    const stamp = ++generation;
    const matched = [];

    for (let i = lowerBound(keys, seek); i < keys.length; i++) {
      if (!keys[i].startsWith(seek)) break;
      const owner = owners[i];
      if (stamps[owner] === stamp) continue;
      stamps[owner] = stamp;

      /* Остальные слова запроса проверяем по словам названия. Кандидатов
         здесь единицы, поэтому разбор строки на этом шаге ничего не
         стоит — в отличие от прежнего перебора всех подсказок. */
      if (rest.length) {
        const words = wordStarts(labels[owner]);
        if (!rest.every((t) => words.some((w) => w.startsWith(t)))) continue;
      }

      if (accept && !accept(ids[owner] ? String(ids[owner]) : undefined, hints[owner])) continue;
      matched.push(owner);
    }

    /* Сортируем только совпавшие — их единицы, а не весь массив.
       При равном числе туров порядок алфавитный, чтобы выдача не
       прыгала между перезагрузками. */
    matched.sort((a, b) => ranks[b] - ranks[a] || (labels[a] < labels[b] ? -1 : 1));

    for (let i = 0; i < matched.length && out.length < limit; i++) out.push(item(matched[i]));
    return out;
  }

  return { search, size: labels.length, keyCount: keys.length, generated: index.generated };
}
