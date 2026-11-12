/* LIGHTSPEED CATALOG — браузерная загрузка колоночного каталога.
   Манифест маленький; шарды (кварталы) грузятся только когда запрос по датам их касается.
   Имена файлов содержат хеш → force-cache навсегда. */
import { createCatalog } from "./catalog.mjs";

type Manifest = { v: number; shards: { key: string; file: string; from: string; to: string }[] } & Record<string, unknown>;
export type Catalog = ReturnType<typeof createCatalog>;

let promise: Promise<Catalog | null> | null = null;

const getJson = (url: string) =>
  fetch(url, { cache: "force-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status} ${url}`))));

export function loadCatalog(base = "/assets/data/"): Promise<Catalog | null> {
  if (!promise) {
    /* Адрес манифеста сервер уже вшил в страницу (layout: <meta name="lightspeed-catalog">), поэтому один запрос
       цепочки «указатель → манифест → шарды» убираем. Указатель нужен только если метки нет. */
    const fromMeta = typeof document !== "undefined" ? document.querySelector<HTMLMetaElement>('meta[name="lightspeed-catalog"]')?.content : "";
    promise = (fromMeta ? Promise.resolve(fromMeta) : getJson(`${base}lightspeed-latest.json`).then((l: { catalogFile: string }) => base + l.catalogFile))
      .then((manifestUrl: string) => getJson(manifestUrl))
      .then(async (manifest: Manifest) => {
        const shards = await Promise.all(manifest.shards.map((s) => getJson(base + s.file)));
        return createCatalog(manifest as never, shards);
      })
      .catch((err) => {
        console.warn("LIGHTSPEED: каталог не загрузился:", err);
        promise = null;
        return null;
      });
  }
  return promise;
}
