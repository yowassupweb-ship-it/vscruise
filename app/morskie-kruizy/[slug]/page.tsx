import { notFound } from "next/navigation";
import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import type { Params } from "@/lib/cruises/filters";
import { SEA, seaLandings } from "@/lib/cruises/landings";
import { getDict } from "@/lib/cruises/server";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

async function resolveLanding(params: Props["params"]) {
  const [{ slug }, dict] = await Promise.all([params, getDict()]);
  const landing = seaLandings(dict).find((entry) => entry.path === `${SEA.path}/${slug}`);
  if (!landing) notFound();
  return landing;
}

export async function generateMetadata({ params, searchParams }: Props) {
  return catalogMetadata(await resolveLanding(params), searchParams);
}

export default async function SeaDestinationPage({ params, searchParams }: Props) {
  return <CatalogPage landing={await resolveLanding(params)} searchParams={searchParams} />;
}
