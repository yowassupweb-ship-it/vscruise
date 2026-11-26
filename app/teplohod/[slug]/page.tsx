import type { Metadata } from "next";
import { notFound } from "next/navigation";

import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import { shipPath, type Landing } from "@/lib/cruises/landings";
import { starsText } from "@/lib/cruises/format";
import { getDict } from "@/lib/cruises/server";
import type { Params } from "@/lib/cruises/filters";

/* Страница теплохода — та же выдача с пресетом «этот теплоход». Адрес: /teplohod/<название>-<id>;
   id в конце — единственное, что важно: остальное только для людей и поисковика. */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

async function landingFor(slug: string): Promise<Landing | null> {
  const id = Number(slug.match(/-(\d+)$/)?.[1]);
  const ship = (await getDict()).ships.find((s) => s.id === id);
  if (!ship || shipPath(ship) !== `/teplohod/${slug}`) return null;
  return {
    path: shipPath(ship),
    kind: "static",
    h1: `Теплоход «${ship.name}»: круизы и цены`,
    title: `Теплоход «${ship.name}»: расписание круизов и цены`,
    description: `Речные круизы на теплоходе «${ship.name}»${ship.stars ? ` (${starsText(ship.stars)})` : ""}${ship.operator ? `, оператор: ${ship.operator}` : ""}. Даты отправления, маршруты, цены и свободные каюты.`,
    label: ship.name,
    preset: { ship: [ship.id] },
  };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const l = await landingFor((await params).slug);
  return l ? catalogMetadata(l, searchParams) : {};
}

export default async function ShipRoute({ params, searchParams }: Props) {
  const l = await landingFor((await params).slug);
  if (!l) notFound();
  return <CatalogPage landing={l} searchParams={searchParams} />;
}
