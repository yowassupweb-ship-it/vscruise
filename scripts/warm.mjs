// Прогрев сайта после выкладки: страницы выдачи (кэш поиска и справочников) и фото судов в нужных размерах (кэш оптимизатора Next).
// Кэш оптимизатора лежит внутри релиза (.next/cache) и после каждой выкладки пуст: первый посетитель каждой карточки ждал бы,
// пока слабый сервер пережмёт фото. Скрипт делает эти запросы заранее, спокойно (2 параллельно), чтобы не мешать живым.
// Запуск: node scripts/warm.mjs [адрес, по умолчанию http://127.0.0.1:3006]. Ошибки не фатальны: прогрев необязателен.
import { readdir } from "node:fs/promises";

const base = (process.argv[2] ?? "http://127.0.0.1:3006").replace(/\/$/, "");
const PARALLEL = 2;
/* Ширины карточек выдачи и баннера (см. sizes в CruisePhoto/CruiseCard и deviceSizes в next.config.mjs), качество 70 как у карточек. */
const WIDTHS = [384, 640, 828];
const started = Date.now();

async function pool(urls, label) {
  let next = 0;
  let failed = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < urls.length) {
      const url = urls[next++];
      try {
        const res = await fetch(base + url, { signal: AbortSignal.timeout(30_000) });
        await res.arrayBuffer();
        if (!res.ok) failed++;
      } catch {
        failed++;
      }
    }
  }));
  console.log(`[warm] ${label}: ${urls.length} запросов, ошибок ${failed}`);
}

async function landingPaths() {
  const fixed = ["/", "/kruizy", "/morskie-kruizy", "/teplohody"];
  try {
    const xml = await (await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(15_000) })).text();
    const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => new URL(m[1]).pathname)
      .filter((p) => !p.startsWith("/kruiz/"));
    return [...new Set([...fixed, ...paths])].slice(0, 150);
  } catch {
    return fixed;
  }
}

try {
  await pool(await landingPaths(), "страницы");
  const photos = (await readdir("public/assets/ships")).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const images = photos.flatMap((f) => WIDTHS.map((w) => `/_next/image?url=${encodeURIComponent(`/assets/ships/${f}`)}&w=${w}&q=70`));
  await pool(images, "фото судов");
} catch (e) {
  console.warn("[warm] прервано:", e.message);
}
console.log(`[warm] готово за ${Math.round((Date.now() - started) / 1000)} с`);
