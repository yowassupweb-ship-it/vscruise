import type { Metadata } from "next";
import { notFound } from "next/navigation";

import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import { findLanding } from "@/lib/cruises/landings";
import { getDict } from "@/lib/cruises/server";
import type { Params } from "@/lib/cruises/filters";

/* Посадочные направлений: /kruizy/volga, /kruizy/iz-moskvy, /kruizy/vyhodnogo-dnya… Список строится
   из словаря каталога, поэтому новая река или город появляются сами. Неизвестный адрес — 404. */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const landing = findLanding(await getDict(), (await params).slug);
  if (!landing) notFound();
  return catalogMetadata(landing, searchParams);
}

export default async function LandingRoute({ params, searchParams }: Props) {
  const landing = findLanding(await getDict(), (await params).slug);
  if (!landing) notFound();
  return <CatalogPage landing={landing} searchParams={searchParams} />;
}
