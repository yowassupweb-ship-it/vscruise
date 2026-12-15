import type { MetadataRoute } from "next";

import { allLandings, cruisePath } from "@/lib/cruises/landings";
import { getCatalog, todayIso, type Dict } from "@/lib/cruises/server";
import { landingBase, landingEditorial, landingIndexable, readCruiseSeoState, shipLanding } from "@/lib/cruises/seo";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [catalog, editorial, seo] = await Promise.all([getCatalog(), landingEditorial(), readCruiseSeoState()]);
  const today = todayIso();
  const at = (path: string, photo?: string, lastModified?: string) => ({
    url: new URL(path, SITE_URL).href,
    ...(photo ? { images: [new URL(photo, SITE_URL).href] } : {}),
    ...(lastModified ? { lastModified } : {}),
  });
  const landings = await Promise.all(allLandings(catalog.dict).map(async (landing) => {
    const { count } = await landingBase(landing);
    return landingIndexable(landing, count, editorial) ? at(landing.path) : null;
  }));
  const ships = await Promise.all((catalog.dict.ships as Dict["ships"]).map(async (ship) => {
    const landing = shipLanding(catalog, ship);
    const { count } = await landingBase(landing);
    return landingIndexable(landing, count, editorial) ? at(landing.path, ship.photo) : null;
  }));
  const cruises = catalog.all().filter(({ start }) => start >= today)
    .map(({ id, photo }) => at(cruisePath(id), photo, seo.cruises?.[id]?.lastmod));
  const companyPages = ["/", "/napravleniya", "/teplohody", "/contacts"].map((p) => at(p));
  return [...companyPages, ...landings.filter((entry) => entry !== null), ...ships.filter((entry) => entry !== null), ...cruises];
}
