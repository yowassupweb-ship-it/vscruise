import Link from "next/link";

import CruisePhoto from "./CruisePhoto";

/* Фото-плитка главной.
   dest  — направление (мозаика): фото на всю плитку, затемнение снизу, название и подпись поверх, круглая стрелка;
   promo — быстрый выбор: карточка, фото сверху, название, подпись и кнопка под ним на белом (поверх фото кораблей
           текст не читается). Подпись в несколько строк разделяется переводом строки. */
export default function PhotoTile({
  href, photo, title, sub, variant = "dest", label, sizes,
}: {
  href: string; photo?: string; title: string; sub?: string; variant?: "dest" | "promo"; label?: string; sizes: string;
}) {
  return (
    <Link className={`photo-tile photo-tile--${variant}`} href={href}>
      <span className="photo-tile__media">
        <CruisePhoto src={photo} alt="" sizes={sizes} />
        {/* Кнопка видна только при наведении и фокусе, поверх фото; на тач-экранах её нет (вся карточка и есть ссылка). */}
        {variant === "promo" && <span className="photo-tile__pill" aria-hidden="true">{label ?? "Выбрать круиз"}</span>}
      </span>
      <span className="photo-tile__body">
        <b>{title}</b>
        {sub && sub.split("\n").map((line) => <small key={line}>{line}</small>)}
      </span>
      {variant === "dest" && (
        <span className="photo-tile__go" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4 10h12m-5-5 5 5-5 5" /></svg></span>
      )}
    </Link>
  );
}
