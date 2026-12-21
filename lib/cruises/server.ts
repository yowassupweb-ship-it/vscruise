import { existsSync, readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { createCatalog } from "@/lib/lightspeed/catalog.mjs";
import photoAssets from "@/lib/cruises/photo-assets.json";
import { withBasePath } from "@/lib/basePath";
import { IS_COMBINED, IS_LAVOYAGE } from "@/lib/cruises/source";

/* Серверная копия каталога: читаем собранные scripts/lightspeed/build.mjs файлы
   (тот же каталог, что едет в браузер) и держим в памяти. Перечитываем, когда
   указатель lightspeed-latest.json поменялся. Отсюда SSR выдачи, посадочных и sitemap. */

/* LIGHTSPEED_DIR — общий том с контейнером-обновлятором (docker-compose.yml); по умолчанию public/assets/data. */
export const DATA_DIR = process.env.LIGHTSPEED_DIR || path.join(process.cwd(), "public", "assets", "data");
const PUBLIC_DIR = path.join(process.cwd(), "public", "assets", "data");

/* Каталог лежит в нескольких местах: том обновлятора (LIGHTSPEED_DIR), каталог, вшитый в образ
   (LIGHTSPEED_SEED_DIR), и public/assets/data при локальной разработке. Берём тот, чей указатель
   новее по полю generated: иначе после выката нового образа старый каталог из тома перекрывал бы
   свежий вшитый (так морские круизы не появлялись на стенде). */
let active: { dir: string; at: number } | null = null;

/* Три синхронных чтения файла на вызов, а зовут его и страницы, и отдача файлов каталога (каждый запрос шарда).
   Обновлятор меняет каталог раз в несколько часов, поэтому результат держим 10 секунд. */
export const activeDir = (): string => {
  const now = Date.now();
  if (active && now - active.at < 10_000) return active.dir;
  let best = PUBLIC_DIR;
  let bestGenerated = "";
  /* В Lavoyage/combined тоже смотрим seed и public: в Docker/systemd рабочий том может быть пуст или
     содержать старый каталог Infoflot, а свежий каталог приезжает внутри релиза. */
  const candidates = [DATA_DIR, process.env.LIGHTSPEED_SEED_DIR, PUBLIC_DIR];
  for (const dir of new Set(candidates)) {
    if (!dir) continue;
    const file = path.join(/* turbopackIgnore: true */ dir, "lightspeed-latest.json");
    if (!existsSync(file)) continue;
    try {
      const generated = String(JSON.parse(readFileSync(file, "utf8")).generated ?? "");
      if (generated > bestGenerated) {
        best = dir;
        bestGenerated = generated;
      }
    } catch {
      /* файл дописывается прямо сейчас - пропускаем, возьмём другой */
    }
  }
  active = { dir: best, at: now };
  return best;
};

export type Dict = {
  cities: { id: number; name: string; country?: string }[];
  ships: { id: number; name: string; stars: number; operator: string; photo: string }[];
  rivers: { id: number; name: string }[];
  points: { id: number; name: string }[];
  operators?: { id: number; name: string }[];
};
/** Справочник для клиента (поиск, выдача): только то, что рисуется (класс судна — звёзды в списке «Теплоход»; оператор не нужен),
    а фото уже переведены на локальные копии (короче адрес, меньше HTML и данных гидрации). */
export type ClientDict = {
  cities: { id: number; name: string; country?: string }[];
  ships: { id: number; name: string; stars: number; photo: string }[];
  rivers: { id: number; name: string }[];
  points: { id: number; name: string }[];
  operators: { id: number; name: string }[];
};
type Catalog = ReturnType<typeof createCatalog>;

let cache: { stamp: string; checked: number; catalog: Catalog; generated: string } | null = null;

export const todayIso = () => new Date().toISOString().slice(0, 10);

export async function getCatalog(): Promise<Catalog & { generated: string }> {
  const now = Date.now();
  if (cache && now - cache.checked < 30_000) return Object.assign(cache.catalog, { generated: cache.generated });
  const dir = activeDir();
  const latestPath = path.join(dir, "lightspeed-latest.json");
  const stamp = `${dir}:${(await stat(latestPath)).mtimeMs}`;
  if (cache && cache.stamp === stamp) {
    cache.checked = now;
    return Object.assign(cache.catalog, { generated: cache.generated });
  }
  const latest = JSON.parse(await readFile(latestPath, "utf8"));
  /* turbopackIgnore: каталог лежит в LIGHTSPEED_DIR (том Docker), путь задан средой. Без метки сборщик считает, что
     нужен весь проект, и кладёт в standalone исходники, data/ и логи (100 МБ вместо ~40). */
  const manifest = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ dir, latest.catalogFile), "utf8"));
  const shards = await Promise.all(
    (manifest.shards as { file: string }[]).map(async (s) => JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ dir, s.file), "utf8"))),
  );
  const catalog = createCatalog(manifest, shards);
  cache = { stamp, checked: now, catalog, generated: latest.generated };
  return Object.assign(catalog, { generated: latest.generated });
}

/** Справочник под режим: морские круизы видят только моря, порты и лайнеры из морских заездов, речные только реки и теплоходы.
 *  Общий справочник Infoflot смешивает всё (в «Море» попадали Байкал и «Белая» с нулём заездов), поэтому оставляем
 *  то, что реально есть в заездах нужного режима: так в списках все суда и воды из API, и ничего чужого. */
type Market = "sea" | "river" | "all";
const dictCache = new WeakMap<Catalog, Partial<Record<Market, ClientDict>>>();
const localPhotos: Record<string, string> = photoAssets;

export function dictFor(catalog: Catalog, sea: boolean | null): ClientDict {
  const key = sea === null ? "all" : sea ? "sea" : "river";
  const cached = dictCache.get(catalog)?.[key];
  if (cached) return cached;
  const built = buildDict(catalog, sea);
  const entry = dictCache.get(catalog) ?? {};
  entry[key] = built;
  dictCache.set(catalog, entry);
  return built;
}

function buildDict(catalog: Catalog, sea: boolean | null): ClientDict {
  const dict = catalog.dict as Dict;
  const facets = catalog.search({ sea, limit: 1 }).facets as Record<"city" | "ship" | "river" | "point" | "operator", Record<number, number>>;
  const keep = <T extends { id: number }>(rows: T[], counts: Record<number, number>) => rows.filter((row) => (counts[row.id] ?? 0) > 0);
  /* Речные круизы проходят и через моря, заливы и океаны (Белое, Финский залив, Тихий океан): в списке «Река» им не место,
     они остаются только в режиме морских круизов. «Беломорско-Балтийский канал» и «Белая» под правило не попадают. */
  const SEA_WATER = /(мор[ея]|океан|залив)/i;
  return {
    cities: keep(dict.cities, facets.city),
    ships: keep(dict.ships, facets.ship).map(({ id, name, stars, photo }) => ({ id, name, stars, photo: localPhotos[photo] ?? photo })),
    rivers: keep(dict.rivers, facets.river).filter((r) => sea !== false || !SEA_WATER.test(r.name)),
    points: keep(dict.points, facets.point),
    operators: keep(dict.operators ?? [], facets.operator ?? {}),
  };
}

export async function getDict(): Promise<Dict> {
  return (await getCatalog()).dict as Dict;
}

export async function getIndexPointer(): Promise<{ indexUrl: string; catalogUrl: string }> {
  try {
    const latest = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ activeDir(), "lightspeed-latest.json"), "utf8"));
    return {
      indexUrl: withBasePath(`/assets/data/${latest.indexFile}`),
      catalogUrl: withBasePath(`/assets/data/${latest.catalogFile}`),
    };
  } catch {
    return { indexUrl: "", catalogUrl: "" };
  }
}
