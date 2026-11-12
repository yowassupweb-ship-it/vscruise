"use client";

import Link from "next/link";

import { useFavorites } from "@/lib/favorites";
import { HeartIcon } from "./FavButton";

/* Ссылка на /izbrannoe в хедере со счётчиком отмеченных туров.
   "bar" — внутри стеклянной пилюли на десктопе, "round" — отдельный
   кружок на телефоне. Стили — favorites.css. */
export default function HeaderFav({ variant }: { variant: "bar" | "round" }) {
  const count = useFavorites().length;
  const label = count ? `Избранное: ${count}` : "Избранное";
  const badge = count > 0 && (
    <span className="hdr-fav__count" aria-hidden="true">
      {count > 99 ? "99+" : count}
    </span>
  );

  if (variant === "bar") {
    return (
      <Link className={`hdr-fav bar__fav${count ? " has-items" : ""}`} href="/izbrannoe" aria-label={label} title="Избранное">
        <HeartIcon />
        {badge}
      </Link>
    );
  }

  return (
    <span className="icon-wrap hdr-fav-wrap">
      <Link className={`icon-btn glass hdr-fav${count ? " has-items" : ""}`} href="/izbrannoe" aria-label={label} title="Избранное">
        <HeartIcon />
      </Link>
      {badge}
    </span>
  );
}
