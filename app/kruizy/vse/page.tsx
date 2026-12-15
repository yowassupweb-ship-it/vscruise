import type { Metadata } from "next";
import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import { ALL_CRUISES } from "@/lib/cruises/landings";
import type { Params } from "@/lib/cruises/filters";

type Props = { searchParams: Promise<Params> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return catalogMetadata(ALL_CRUISES, searchParams);
}

export default function AllCruisesPage({ searchParams }: Props) {
  return <CatalogPage landing={ALL_CRUISES} searchParams={searchParams} />;
}
