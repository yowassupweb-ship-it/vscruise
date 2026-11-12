"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { clearFavorites, useFavorites } from "@/lib/favorites";
import { loadCatalog } from "@/lib/lightspeed/catalogClient";
import CruiseCard, { type CardItem } from "./CruiseCard";

type Ship = { id: number; photo?: string };

/* Избранное хранится в браузере (lib/favorites.ts); карточки берём из локального каталога lightspeed. */
export default function FavoritesList() {
  const ids = useFavorites();
  const [items, setItems] = useState<(CardItem & { photo?: string })[] | null>(null);

  useEffect(() => {
    let live = true;
    loadCatalog().then((c) => {
      if (!live) return;
      if (!c) return setItems([]);
      const ships = new Map((c.dict.ships as Ship[]).map((s) => [s.id, s.photo]));
      const rows: (CardItem & { photo?: string })[] = [];
      for (const id of ids) {
        const it = c.get(Number(id)) as CardItem | null;
        if (it) rows.push({ ...it, photo: it.ship ? ships.get(it.ship.id) : undefined });
      }
      setItems(rows);
    });
    return () => {
      live = false;
    };
  }, [ids]);

  if (items === null) return <p>Загрузка…</p>;
  if (!items.length) {
    return (
      <p>
        Пока пусто. Нажмите сердечко на карточке круиза — он появится здесь. <Link href="/kruizy">К каталогу круизов</Link>
      </p>
    );
  }
  return (
    <>
      <div className="cat__grid">
        {items.map((it) => (
          <CruiseCard key={it.id} item={it} photo={it.photo} />
        ))}
      </div>
      <p style={{ marginTop: 24 }}>
        <button type="button" className="btn btn-quiet btn-sm" onClick={clearFavorites}>
          Очистить избранное
        </button>
      </p>
    </>
  );
}
