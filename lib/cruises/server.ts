import { existsSync, readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { createCatalog } from "@/lib/lightspeed/catalog.mjs";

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
export const activeDir = (): string => {
  let best = PUBLIC_DIR;
  let bestGenerated = "";
  for (const dir of new Set([DATA_DIR, process.env.LIGHTSPEED_SEED_DIR, PUBLIC_DIR])) {
    if (!dir) continue;
    const file = path.join(dir, "lightspeed-latest.json");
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
  return best;
};

export type Dict = {
  cities: { id: number; name: string }[];
  ships: { id: number; name: string; stars: number; operator: string; photo: string }[];
  rivers: { id: number; name: string }[];
  points: { id: number; name: string }[];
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
  const manifest = JSON.parse(await readFile(path.join(dir, latest.catalogFile), "utf8"));
  const shards = await Promise.all(
    (manifest.shards as { file: string }[]).map(async (s) => JSON.parse(await readFile(path.join(dir, s.file), "utf8"))),
  );
  const catalog = createCatalog(manifest, shards);
  cache = { stamp, checked: now, catalog, generated: latest.generated };
  return Object.assign(catalog, { generated: latest.generated });
}

export async function getDict(): Promise<Dict> {
  return (await getCatalog()).dict as Dict;
}

export async function getIndexPointer(): Promise<{ indexUrl: string; catalogUrl: string }> {
  try {
    const latest = JSON.parse(await readFile(path.join(activeDir(), "lightspeed-latest.json"), "utf8"));
    return { indexUrl: `/assets/data/${latest.indexFile}`, catalogUrl: `/assets/data/${latest.catalogFile}` };
  } catch {
    return { indexUrl: "", catalogUrl: "" };
  }
}
