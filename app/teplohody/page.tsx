import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";
import { SITE_URL, IS_PROD_DEPLOYMENT } from "@/lib/site";
import { shipPath } from "@/lib/cruises/landings";
import { getCatalog, todayIso } from "@/lib/cruises/server";
import { plural } from "@/lib/cruises/format";

const TITLE = "Теплоходы речных круизов: расписание и цены";
const DESCRIPTION = "Все теплоходы, на которых проходят речные круизы: расписание, ближайшие даты и цены от.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/teplohody" },
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
};

export default async function ShipsPage() {
  const catalog = await getCatalog();
  const today = todayIso();
  const rows = catalog.dict.ships
    .map((s: { id: number; name: string; stars: number; operator: string }) => {
      const r = catalog.search({ fromDay: today, minFree: 1, ship: [s.id], limit: 1 });
      return { ...s, count: r.count as number, from: r.price?.min as number | undefined };
    })
    .filter((s: { count: number }) => s.count > 0)
    .sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "ru"));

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

  return (<>
    <div className="container prose-page" style={{ maxWidth: "none" }}>
      <PageBack/>
      <JsonLd data={graph} />
      <h1>Теплоходы</h1>
      <p>
        {rows.length} {plural(rows.length, "теплоход", "теплохода", "теплоходов")} с открытыми датами. Выберите судно — покажем расписание круизов и цены.
      </p>
      <ul className="tiles">
        {rows.map((s: { id: number; name: string; count: number; from?: number }) => (
          <li key={s.id}>
            <Link className="tile" href={shipPath(s)}>
              <span>{s.name}</span>
              <small>
                {s.count} {plural(s.count, "заезд", "заезда", "заездов")}
              </small>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"Теплоходы"}]}/></>
  );
}
