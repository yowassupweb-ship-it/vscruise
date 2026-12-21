"use client";

import { toggleFavorite, useFavorites } from "@/lib/favorites";
import { BASE_PATH, withBasePath } from "@/lib/basePath";

/* Сердечко «в избранное» — в правом верхнем углу фото карточки
   (TourCard.tsx) и страницы тура. Растровые иконки сайта, один силуэт:
   пустое — heart-glass.png (контур с полупрозрачной белой заливкой),
   отмеченное — heart-red.png. Обе картинки в разметке сразу, переключает их CSS
   (favorites.css) — красная не догружается в момент нажатия.
   Хранение — lib/favorites.ts. */
export default function FavButton({ id, title }: { id: string; title: string }) {
  const active = useFavorites().includes(id);

  return (
    <button
      className={`fav-btn${active ? " is-active" : ""}`}
      type="button"
      aria-pressed={active}
      aria-label={active ? `Убрать из избранного: ${title}` : `В избранное: ${title}`}
      title={active ? "Убрать из избранного" : "В избранное"}
      onClick={() => toggleFavorite(id)}
    >
      {/* Пустое сердце — одна картинка: контур и полупрозрачная белая
         заливка запечены вместе (heart-glass.png). Заливка отдельным
         слоем с маской и backdrop-filter при подъёме карточки на hover
         отставала на кадр от контура и выезжала из-под обводки. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fav-btn__off" src={withBasePath("/assets/icons/heart-glass.png")} alt="" width={22} height={22} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fav-btn__on" src={withBasePath("/assets/icons/heart-red.png")} alt="" width={22} height={22} />
    </button>
  );
}

/* Сердце для хедера (HeaderFav.tsx): белое на сером стекле — растровый серый контур туда не подходит, поэтому
   значок из коллекции vs-travel рисуется маской и красится цветом текста (favorites.css, .hdr-heart): контур
   (heart-line.png), а у избранного с отмеченными турами — залитое (heart-fill.png). */
export function HeartIcon() {
  const style = BASE_PATH
    ? ({
        "--heart-line": `url(${BASE_PATH}/assets/icons/heart-line.png)`,
        "--heart-fill": `url(${BASE_PATH}/assets/icons/heart-fill.png)`,
      } as React.CSSProperties)
    : undefined;
  return <span className="hdr-heart" aria-hidden="true" style={style} />;
}
