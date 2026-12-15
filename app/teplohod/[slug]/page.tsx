import type { Metadata } from "next";
import { notFound } from "next/navigation";

import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import { shipPath, type Landing } from "@/lib/cruises/landings";
import { getCatalog } from "@/lib/cruises/server";
import { shipLanding } from "@/lib/cruises/seo";
import type { Params } from "@/lib/cruises/filters";

/* Страница теплохода — та же выдача с пресетом «этот теплоход». Адрес: /teplohod/<название>-<id>;
   id в конце — единственное, что важно: остальное только для людей и поисковика. */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

async function landingFor(slug: string): Promise<Landing | null> {
  const id = Number(slug.match(/-(\d+)$/)?.[1]);
  const catalog = await getCatalog();
  const ship = catalog.dict.ships.find((s: { id: number }) => s.id === id);
  if (!ship || shipPath(ship) !== `/teplohod/${slug}`) return null;
  return shipLanding(catalog, ship);
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const l = await landingFor((await params).slug);
  if (!l) notFound();
  return catalogMetadata(l, searchParams);
}

export default async function ShipRoute({ params, searchParams }: Props) {
  const l = await landingFor((await params).slug);
  if (!l) notFound();
  return <CatalogPage landing={l} searchParams={searchParams} />;
}
