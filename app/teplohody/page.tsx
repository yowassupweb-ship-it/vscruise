import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import FleetBrowser, { type FleetShip } from "@/components/cruise/FleetBrowser";
import type { Metadata } from "next";

import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";
import { SITE_URL, IS_PROD_DEPLOYMENT } from "@/lib/site";
import { shipPath } from "@/lib/cruises/landings";
import { getCatalog, todayIso } from "@/lib/cruises/server";
import { plural } from "@/lib/cruises/format";
import { shipCover } from "@/lib/cruises/ship-covers";

const TITLE = "Теплоходы речных круизов: расписание и цены";
const DESCRIPTION = "Все теплоходы, на которых проходят речные круизы: расписание, ближайшие даты и цены от.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/teplohody" },
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
};

type DictShip = { id: number; name: string; stars: number; operator: string; photo: string };

export default async function ShipsPage() {
  const catalog = await getCatalog();
  const today = todayIso();

  /* По каждому судну: сколько заездов с каютами, цена от, ближайший заезд и воды, по которым оно ходит.
     Сначала речные заезды, а если их нет, морские (лайнер). */
  const ships: FleetShip[] = (catalog.dict.ships as DictShip[])
    .map((s): FleetShip | null => {
      for (const sea of [false, true]) {
        const found = catalog.search({ fromDay: today, minFree: 1, ship: [s.id], sea, limit: 1 });
        if (found.count > 0) {
          const first = found.items[0];
          return {
            id: s.id,
            name: s.name,
            stars: s.stars,
            operator: s.operator,
            photo: shipCover(s.id).photo,
            type: shipCover(s.id).type,
            href: shipPath(s),
            sea,
            count: found.count as number,
            from: found.price?.min as number | undefined,
            next: first?.start as string | undefined,
            waters: (first?.rivers ?? []).slice(0, 2) as string[],
          };
        }
      }
      return null;
    })
    .filter((s): s is FleetShip => s !== null)
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path: "/teplohody", name: TITLE, description: DESCRIPTION, type: "CollectionPage" }),
      breadcrumbs([
        { name: "Главная", url: `${SITE_URL}/` },
        { name: "Теплоходы", url: `${SITE_URL}/teplohody` },
      ]),
    ],
  };

  return (
    <>
      <div className="container container--wide fleet-page">
        <PageBack />
        <JsonLd data={graph} />
        <h1 className="fleet-page__title">Теплоходы</h1>
        <p className="fleet-page__lead">{ships.length} {plural(ships.length, "судно", "судна", "судов")} с открытыми датами</p>
        <FleetBrowser ships={ships} />
      </div>
      <PageTrail items={[{ label: "Главная", href: "/" }, { label: "Теплоходы" }]} />
    </>
  );
}
