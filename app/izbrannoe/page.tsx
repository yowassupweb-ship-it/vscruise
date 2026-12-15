import type { Metadata } from "next";
import { Suspense } from "react";

import FavoritesList from "@/components/cruise/FavoritesList";
import { pageMetadata } from "@/lib/cruises/seo";

export const metadata: Metadata = pageMetadata({
  path: "/izbrannoe",
  title: "Избранное",
  description: "Отмеченные круизы и подборки круизов «Вокруг света».",
  indexable: false,
});

export default function FavoritesPage() {
  return (
    <Suspense fallback={<section className="favpage"><div className="container"><h1 className="favpage__title">Избранное</h1></div></section>}>
      <FavoritesList />
    </Suspense>
  );
}
