import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";

import covers from "./ship-covers.json";

/* Официальные фото и тип судов из Infoflot (scripts/infoflot/ship-photos.mjs). В каталоге у судна лежит фото маршрута
   (город, музей), поэтому страница флота берёт обложку отсюда. Скачанный файл отдаём с нашего домена, иначе ссылкой. */
type Cover = { photo: string | null; type: string };
const map = covers as Record<string, Cover>;

const localName = (url: string) => `${createHash("sha1").update(url).digest("hex").slice(0, 12)}${path.extname(new URL(url).pathname) || ".jpg"}`;

export function shipCover(id: number): { photo?: string; type: string } {
  const c = map[String(id)];
  if (!c) return { type: "" };
  if (!c.photo) return { type: c.type };
  const name = localName(c.photo);
  return { photo: existsSync(path.join(process.cwd(), "public", "assets", "ships", name)) ? `/assets/ships/${name}` : c.photo, type: c.type };
}
