import Price from "@/components/cruise/Price";
import CruisePhoto from "./CruisePhoto";
import Link from "next/link";

import FavButton from "@/components/Favorites/FavButton";
import { cabinsText, daysText, dateRange } from "@/lib/cruises/format";
import { cruisePath } from "@/lib/cruises/landings";

export type CardItem = {
  id: number;
  start: string;
  time: string;
  days: number;
  price: number;
  free: number;
  discount: number;
  city?: string;
  ship?: { id: number; name: string; stars: number; operator: string };
  rivers: string[];
  route: string;
  /** Морской круиз: счётчик кают в API условный (1000), поэтому его не показываем. */
  sea?: boolean;
};

/* Карточка заезда. Никаких сдвигов при наведении (правило сайта): hover меняет только цвет и тень. */
export default function CruiseCard({ item, photo, priority = false }: { item: CardItem; photo?: string; priority?: boolean }) {
  const title = item.route || item.city || (item.sea ? "Морской круиз" : "Речной круиз");
  const vessel = item.sea ? "Лайнер" : "Теплоход";
  return (
    <article className="cruise-card">
      <div className="cruise-card__media">
        <Link className="cruise-card__photo-link" href={cruisePath(item.id)} aria-label={`Открыть круиз: ${title}, ${dateRange(item.start,item.days)}`}>
          <CruisePhoto src={photo} alt={item.ship ? `${vessel} ${item.ship.name}` : ""} sizes="(max-width: 600px) 100vw, (max-width: 960px) 50vw, 33vw" priority={priority} />
        </Link>
        <FavButton id={String(item.id)} title={title} />
        {item.discount > 0 && item.discount < 100 && <span className="badge badge--brand cruise-card__disc">−{item.discount}%</span>}
      </div>
      <div className="cruise-card__body">
        <p className="cruise-card__meta">
          <span>
            {dateRange(item.start, item.days)}
          </span>
          <span className="cruise-card__duration">{daysText(item.days)}</span>
        </p>
        <h3 className="cruise-card__title"><Link href={cruisePath(item.id)}>{title}</Link></h3>
        <p className="cruise-card__ship">
          {item.ship && <span>{vessel} «{item.ship.name}»</span>}
          {item.rivers.length > 0 && <span className="cruise-card__rivers">{item.rivers.slice(0, 2).join(", ")}</span>}
        </p>
      </div>
      <div className="cruise-card__booking">
        <div className="cruise-card__foot">
          <div>
            <span className="cruise-card__from">от</span> <b className="cruise-card__price"><Price value={item.price}/></b>
          </div>
          {!item.sea && <span className={`cruise-card__free${item.free <= 5 ? " is-low" : ""}`}>{cabinsText(item.free)}</span>}
        </div>
        <Link className="btn cruise-card__more" href={cruisePath(item.id)}>
          Подробнее
        </Link>
      </div>
    </article>
  );
}
