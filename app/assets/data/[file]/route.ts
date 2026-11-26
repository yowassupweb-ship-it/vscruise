import { readFile } from "node:fs/promises";
import path from "node:path";

import { activeDir } from "@/lib/cruises/server";

/* Отдача файлов lightspeed из LIGHTSPEED_DIR (общий том в Docker). Нужна, потому что Next раздаёт public/
   только то, что лежало на момент старта, а контейнер-обновлятор кладёт новые файлы на работающий сервер.
   Если файл есть в public/assets/data, его отдаёт Next раньше этого маршрута. Имена с хешем неизменны:
   кэш на год; указатель lightspeed-latest.json — короткий. */
const HASHED = /^(lightspeed|catalog)-[a-f0-9]{8}(-[0-9a-z]+)?\.json$/;

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const hashed = HASHED.test(file);
  if (!hashed && file !== "lightspeed-latest.json") return new Response("Not found", { status: 404 });
  /* Файл с хешем ищем сначала в свежем каталоге, затем в остальных (вшитом в релиз, в public): подготовленные заранее
     страницы («О нас», «Гид») держат ссылку на индекс из сборки, а обновлятор после пересборки каталога удаляет его
     из своего тома. Указатель lightspeed-latest.json берём только из свежего каталога. */
  const dirs = hashed
    ? [...new Set([activeDir(), process.env.LIGHTSPEED_DIR, process.env.LIGHTSPEED_SEED_DIR].filter((d): d is string => !!d))]
    : [activeDir()];
  for (const dir of dirs) {
    try {
      const body = await readFile(path.join(/* turbopackIgnore: true */ dir, file));
      return new Response(body, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": hashed ? "public, max-age=31536000, immutable" : "public, max-age=60, stale-while-revalidate=300",
        },
      });
    } catch {
      /* нет в этом каталоге, пробуем следующий */
    }
  }
  return new Response("Not found", { status: 404 });
}
