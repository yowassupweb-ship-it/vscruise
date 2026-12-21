import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import FleetBrowser, { type FleetShip } from "@/components/cruise/FleetBrowser";
import type { Metadata } from "next";

import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { pageMetadata } from "@/lib/cruises/seo";
import { shipPath } from "@/lib/cruises/landings";
import { getCatalog, todayIso } from "@/lib/cruises/server";
import { plural } from "@/lib/cruises/format";
import { shipCover } from "@/lib/cruises/ship-covers";

const TITLE = "Теплоходы речных круизов: расписание и цены";
const DESCRIPTION = "Все теплоходы, на которых проходят речные круизы: расписание, ближайшие даты и цены от.";

export const metadata: Metadata = pageMetadata({ path: "/teplohody", title: TITLE, description: DESCRIPTION });

type DictShip = { id: number; name: string; stars: number; operator: string; photo: string };

export default async function ShipsPage() {
  const catalog = await getCatalog();
  const today = todayIso();

  /* По каждому судну: сколько заездов с каютами, цена от, ближайший заезд и воды, по которым оно ходит.
     Сначала речные заезды, а если их нет, морские (лайнер). В объединённом каталоге одно и то же
     судно приходит из двух источников с разными id — склеиваем по названию, суммируем заезды и берём
     карточку того источника, где есть класс/тип/фото. */
  const groups = new Map<string, FleetShip[]>();
  const norm = (value: string) => value.toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  for (const s of catalog.dict.ships as DictShip[]) {
    let ship: FleetShip | null = null;
    for (const sea of [false, true]) {
      const found = catalog.search({ fromDay: today, minFree: 1, ship: [s.id], sea, limit: 1 });
      if (found.count > 0) {
        const first = found.items[0];
        ship = {
          id: s.id,
          name: s.name,
          stars: s.stars,
          operator: s.operator,
          photo: shipCover(s.id).photo || s.photo,
          type: shipCover(s.id).type || (sea ? "Лайнер" : "Теплоход"),
          href: shipPath(s),
          sea,
          count: found.count as number,
          from: found.price?.min as number | undefined,
          next: first?.start as string | undefined,
          waters: (first?.rivers ?? []).slice(0, 2) as string[],
        };
        break;
      }
    }
    if (!ship) continue;
    const key = norm(ship.name);
    const list = groups.get(key) ?? [];
    list.push(ship);
    groups.set(key, list);
  }
  const ships: FleetShip[] = [...groups.values()]
    .map((members): FleetShip => {
      const score = (ship: FleetShip) => (shipCover(ship.id).type ? 2 : 0) + (ship.stars > 0 ? 1 : 0);
      const primary = [...members].sort((a, b) => score(b) - score(a) || a.id - b.id)[0];
      const from = members.map((ship) => ship.from).filter((value): value is number => typeof value === "number");
      const next = members.map((ship) => ship.next).filter((value): value is string => Boolean(value)).sort()[0];
      const waters = [...new Set(members.flatMap((ship) => ship.waters))].slice(0, 2);
      return {
        ...primary,
        photo: primary.photo || members.find((ship) => ship.photo)?.photo,
        count: members.reduce((sum, ship) => sum + ship.count, 0),
        from: from.length ? Math.min(...from) : undefined,
        next,
        waters,
      };
    })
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
