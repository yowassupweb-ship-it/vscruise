import { createHash } from "node:crypto";
import path from "node:path";

import photoAssets from "./photo-assets.json";
import covers from "./ship-covers.json";

/* Один и тот же снимок Infoflot приходит под разными адресами: booking.infoflot.com, old.infoflot.com и наша локальная копия
   (/assets/ships/…, из photo-assets.json или из обложек судов ship-covers.json). Ключ снимка: имя исходного файла (хеш Infoflot)
   без хоста. По нему галереи отсекают повторы: иначе первое фото (локальная копия) и второе (тот же снимок из API) совпадали. */
const localOf = (url: string) => `/assets/ships/${createHash("sha1").update(url).digest("hex").slice(0, 12)}${path.extname(new URL(url).pathname) || ".jpg"}`;
const fileOf = (url: string) => url.split("/").pop() ?? url;
const HOSTS = ["https://booking.infoflot.com", "https://old.infoflot.com"];

/* Локальные копии, имя которых не выводится из адреса (photo-assets.json), сводим к исходному файлу. Остальные копии
   (scripts/infoflot/photos.mjs, обложки судов) названы sha1 адреса: их ключи считаются от адреса для обоих хостов Infoflot. */
const sourceOfLocal = new Map<string, string>();
for (const [url, local] of Object.entries(photoAssets as Record<string, string>)) sourceOfLocal.set(local, fileOf(url));
for (const { photo } of Object.values(covers as Record<string, { photo: string | null }>)) {
  if (photo) sourceOfLocal.set(localOf(photo), fileOf(photo));
}

/** Все имена одного снимка: имя файла Infoflot и его возможные локальные копии. Снимки совпадают, если пересекся хоть один ключ. */
export function photoKeys(src: string): string[] {
  if (src.startsWith("/")) return [src, sourceOfLocal.get(src) ?? src];
  const tail = src.replace(/^https?:\/\/[^/]+/, "");
  const keys = [fileOf(src), ...(HOSTS.some((h) => src.startsWith(h)) ? HOSTS.map((h) => localOf(h + tail)) : [localOf(src)])];
  return keys;
}

/** Набор для отсечения повторов: add() возвращает false, если такой снимок уже был. */
export function photoDedupe() {
  const seen = new Set<string>();
  return (src: string) => {
    const keys = photoKeys(src);
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  };
}
