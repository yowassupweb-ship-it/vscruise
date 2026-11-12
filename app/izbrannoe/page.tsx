import type { Metadata } from "next";

import FavoritesList from "@/components/cruise/FavoritesList";
import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";

export const metadata: Metadata = {
  title: "Избранное",
  robots: { index: false, follow: true },
  alternates: { canonical: "/izbrannoe" },
};

export default function FavoritesPage() {
  return (
    <><div className="container prose-page" style={{ maxWidth: "none" }}>
      <PageBack/>
      <h1>Избранное</h1>
      <FavoritesList />
    </div><PageTrail items={[{label:"Главная",href:"/"},{label:"Избранное"}]}/></>
  );
}
