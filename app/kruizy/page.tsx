import type { Metadata } from "next";

import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import { CATALOG } from "@/lib/cruises/landings";
import type { Params } from "@/lib/cruises/filters";

type Props = { searchParams: Promise<Params> };

export const generateMetadata = ({ searchParams }: Props): Promise<Metadata> => catalogMetadata(CATALOG, searchParams);

export default function KruizyPage({ searchParams }: Props) {
  return <CatalogPage landing={CATALOG} searchParams={searchParams} />;
}
