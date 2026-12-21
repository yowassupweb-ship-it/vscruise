/* LIGHTSPEED CATALOG — браузерная загрузка колоночного каталога.
   Манифест маленький; шарды (кварталы) грузятся только когда запрос по датам их касается.
   Имена файлов содержат хеш → force-cache навсегда. */
import { createCatalog } from "./catalog.mjs";
import { withBasePath } from "@/lib/basePath";

type Manifest = { v: number; shards: { key: string; file: string; from: string; to: string }[] } & Record<string, unknown>;
export type Catalog = ReturnType<typeof createCatalog>;

let promise: Promise<Catalog | null> | null = null;

const getJson = (url: string) =>
  fetch(url, { cache: "force-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status} ${url}`))));

function fetchCatalog(base: string): Promise<Catalog | null> {
  /* Адрес манифеста сервер уже вшил в страницу (layout: <meta name="lightspeed-catalog">), поэтому один запрос
     цепочки «указатель → манифест → шарды» убираем. Указатель нужен только если метки нет. */
  const fromMeta = typeof document !== "undefined" ? document.querySelector<HTMLMetaElement>('meta[name="lightspeed-catalog"]')?.content : "";
  return (fromMeta ? Promise.resolve(fromMeta) : getJson(`${base}lightspeed-latest.json`).then((l: { catalogFile: string }) => base + l.catalogFile))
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

/* Каталог (около 155 КБ gzip и разбор в типизированные массивы) нужен для фильтров, а не для первой отрисовки: страница
   уже пришла с готовой выдачей. Если грузить его сразу после гидрации, он делит канал с главной картинкой (LCP) и шрифтами,
   на мобильной сети это секунды. Поэтому ждём события load и простоя процессора, а тронул страницу человек раньше
   (нажатие, клавиша, касание, фокус в поле), стартуем сразу. */
const INTENT = ["pointerdown", "keydown", "touchstart", "focusin"] as const;

export function loadCatalog(base = withBasePath("/assets/data/")): Promise<Catalog | null> {
  if (!promise) {
    promise = new Promise<Catalog | null>((resolve) => {
      let started = false;
      const stop = () => INTENT.forEach((name) => document.removeEventListener(name, go, true));
      function go() {
        if (started) return;
        started = true;
        stop();
        resolve(fetchCatalog(base));
      }
      if (typeof document === "undefined") return go();
      INTENT.forEach((name) => document.addEventListener(name, go, { capture: true, passive: true }));
      const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 800));
      if (document.readyState === "complete") idle();
      else window.addEventListener("load", idle, { once: true });
    });
  }
  return promise;
}
