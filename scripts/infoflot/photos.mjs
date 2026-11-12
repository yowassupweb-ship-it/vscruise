// Скачивает фото теплоходов из data/cruises.json в public/assets/ships/, чтобы сайт не зависел от сети в рантайме.
// Имя файла = первые 12 символов sha1 адреса фото + расширение, поэтому уже скачанное не грузится повторно,
// а build.mjs находит файл по адресу без отдельной таблицы. Недоступное фото пропускается (останется ссылка на Infoflot).
// Запуск: node scripts/infoflot/photos.mjs
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

export const SHIPS_DIR = 'public/assets/ships';
export const localName = (url) => `${createHash('sha1').update(url).digest('hex').slice(0, 12)}${path.extname(new URL(url).pathname) || '.jpg'}`;

async function download(url, file, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw new Error(`не картинка: ${type}`);
      const tmp = `${file}.tmp`;
      await writeFile(tmp, Buffer.from(await res.arrayBuffer()));
      await rename(tmp, file);
      return true;
    } catch (e) {
      if (i === tries - 1) {
        console.warn(`[photos] ${url}: ${e.message}`);
        return false;
      }
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
}

async function main() {
  const { cruises } = JSON.parse(await readFile('data/cruises.json', 'utf8'));
  const urls = [...new Set(cruises.map((c) => c.photo).filter(Boolean))];
  await mkdir(SHIPS_DIR, { recursive: true });
  const todo = urls.filter((u) => !existsSync(path.join(SHIPS_DIR, localName(u))));
  let ok = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < todo.length) {
        const u = todo[next++];
        if (await download(u, path.join(SHIPS_DIR, localName(u)))) ok++;
      }
    }),
  );
  console.log(`[photos] всего ${urls.length}, скачано ${ok}, уже было ${urls.length - todo.length}, не удалось ${todo.length - ok}`);
}

if (process.argv[1]?.endsWith('photos.mjs')) await main();
