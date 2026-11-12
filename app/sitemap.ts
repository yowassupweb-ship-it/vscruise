import type { MetadataRoute } from "next";

import { MIN_INDEXABLE, allLandings, cruisePath, shipPath } from "@/lib/cruises/landings";
import { fromParams, toQuery, withPreset } from "@/lib/cruises/filters";
import { getCatalog, todayIso } from "@/lib/cruises/server";
import { SITE_URL } from "@/lib/site";

/* Карта сайта по стратегии корпсайта: посадочная попадает сюда, только если её индексируют
   (не меньше MIN_INDEXABLE заездов — тот же порог, что noindex в CatalogPage); заезды — все,
   что есть в каталоге. lastmod не выдумываем: даты обновления у нас нет, а «сегодня» на каждом
   обходе вредит. Фото теплоходов — в sitemap картинок. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getCatalog();
  const today = todayIso();
  const at = (path: string, images?: string[]) => ({ url: `${SITE_URL}${path}`, ...(images?.length ? { images } : {}) });

  const count = (preset: Parameters<typeof withPreset>[1]) =>
    catalog.search({ ...toQuery(withPreset(fromParams({}), preset), today), limit: 1 }).count as number;

  const landings = allLandings(catalog.dict).filter((l) => count(l.preset) >= MIN_INDEXABLE);
  const ships = (catalog.dict.ships as { id: number; name: string; photo: string }[])
    .filter((s) => count({ ship: [s.id] }) >= MIN_INDEXABLE)
    .map((s) => at(shipPath(s), s.photo ? [s.photo.startsWith("/") ? `${SITE_URL}${s.photo}` : s.photo] : undefined));
  const cruises = (catalog.all() as { id: number }[]).map((c) => at(cruisePath(c.id)));

  return [at(""), ...landings.map((l) => at(l.path)), at("/teplohody"), at("/morskie-kruizy"), ...ships, ...["/guide", "/about", "/contacts"].map((p) => at(p)), ...cruises];
}
