import Link from "next/link";

import FavButton from "@/components/Favorites/FavButton";
import Price from "@/components/cruise/Price";
import { cabinsText, daysText, dateRange, dateRu, plural } from "@/lib/cruises/format";
import { cruisePath } from "@/lib/cruises/landings";
import type { CatalogView } from "@/lib/cruises/filters";
import { cancelWarm, warmCruise } from "@/lib/cruises/warm";
import CruiseLeadButton from "./CruiseLeadButton";
import CruisePhoto from "./CruisePhoto";

export type CardItem = {
  /** Название программы («Байкальская экспедиция»), есть примерно у трети круизов. */
  title?: string;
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
  /** Склеенная карточка: сколько заездов (судно, маршрут и длительность те же) и дата последнего. price тогда минимальная по группе. */
  dates?: number;
  lastStart?: string;
  /** Заезды склеенной группы по дате: для списка при наведении на «+N». */
  alt?: { id: number; start: string; price: number }[];
};

/* Меньше этого числа кают — подсвечиваем «мало». */
const LOW_FREE = 5;

const ShipIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
    <path d="M19.4 16.3 21 12H3l1.6 4.3" />
    <path d="M12 12V6m0 0H8l-1 4m5-4h3l1 4" />
  </svg>
);

/* Lucide calendar-days. */

const FreeIcon =({ kind }: { kind: "ok" | "low" | "none" }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {kind === "ok" && <><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>}
    {kind === "low" && <><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></>}
    {kind === "none" && <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>}
  </svg>
);

/* Карточка заезда. Никаких сдвигов при наведении (правило сайта): hover меняет только цвет и тень. */
export default function CruiseCard({ item, photo, priority = false, view = "grid" }: { item: CardItem; photo?: string; priority?: boolean; view?: CatalogView }) {
  const title = item.route || item.city || (item.sea ? "Морской круиз" : "Речной круиз");
  const vessel = item.sea ? "Лайнер" : "Теплоход";
  const sizes = view === "grid" ? "(max-width: 600px) 100vw, (max-width: 960px) 50vw, 33vw" : "(max-width: 600px) 112px, 240px";
  const href = cruisePath(item.id);
  const range = dateRange(item.start, item.days);
  const freeKind = item.free <= 0 ? "none" : item.free <= LOW_FREE ? "low" : "ok";

  return (
    <article className="cruise-card" onPointerEnter={() => warmCruise(item.id)} onPointerLeave={() => cancelWarm(item.id)} onTouchStart={() => warmCruise(item.id, 0)} onFocus={() => warmCruise(item.id, 0)}>
      <div className="cruise-card__media">
        <Link className="cruise-card__photo-link" href={href} aria-label={`Открыть круиз: ${title}, ${range}`}>
          <CruisePhoto src={photo} alt={item.ship ? `${vessel} ${item.ship.name}` : ""} sizes={sizes} priority={priority} />
        </Link>
        <FavButton id={String(item.id)} title={title} />
      </div>

      <div className="cruise-card__body">
        <p className="cruise-card__meta">
          {/* Склеенные даты: дата и «+N дат» на одной плашке; при наведении или фокусе — список всех дат группы со ссылками
              на заезды. Без других дат — просто дата. */}
          {item.dates && item.dates > 1 ? (
            <span className="cruise-card__dates" tabIndex={0} aria-label={`${range}, ещё ${item.dates - 1} ${plural(item.dates - 1, "дата", "даты", "дат")}`}>
              <span>{range}</span>
              <span className="cruise-card__plus">+{item.dates - 1} {plural(item.dates - 1, "дата", "даты", "дат")}</span>
              {item.alt && item.alt.length > 0 && (
                <span className="cruise-card__pop" role="list">
                  {item.alt.map((d) => (
                    <Link key={d.id} role="listitem" href={cruisePath(d.id)} className={d.id === item.id ? "is-current" : undefined} aria-current={d.id === item.id || undefined}>
                      <span>{dateRange(d.start, item.days)}</span>
                      {d.price > 0 && <small>от {d.price.toLocaleString("ru-RU")} ₽</small>}
                    </Link>
                  ))}
                  {item.dates > item.alt.length && <span className="cruise-card__pop-more">и ещё {item.dates - item.alt.length}</span>}
                </span>
              )}
            </span>
          ) : (
            <span className="cruise-card__dates">{range}</span>
          )}
          <span className="cruise-card__duration">{daysText(item.days)}</span>
        </p>
        {/* Два сценария: есть название программы — оно заголовок, маршрут второй строкой; нет — заголовок сам маршрут. */}
        <h3 className="cruise-card__title"><Link href={href}>{item.title || title}</Link></h3>
        {item.title && <p className="cruise-card__route">{title}</p>}
        {item.ship && (
          <p className="cruise-card__ship"><ShipIcon /><span>{vessel} «{item.ship.name}»</span></p>
        )}
        {item.rivers.length > 0 && (
          <ul className="cruise-card__tags" aria-label={item.sea ? "Моря" : "Реки"}>
            {item.rivers.slice(0, 2).map((river) => <li key={river}>{river}</li>)}
          </ul>
        )}
      </div>

      <div className="cruise-card__booking">
        <div className="cruise-card__foot">
          {/* maxDiscount из Infoflot — наибольшая скидка по любой категории, а не скидка на «от»-цену: так и называем. */}
          {item.discount > 0 && item.discount < 100 && <span className="cruise-card__disc">Скидка до {item.discount}%</span>}
          <span className="cruise-card__priceline">
            <span className="cruise-card__from">от</span>
            <b className="cruise-card__price"><Price value={item.price} /></b>
          </span>
          {!item.sea && (
            <span className={`cruise-card__free${freeKind === "ok" ? "" : ` is-${freeKind}`}`}>
              <FreeIcon kind={freeKind} />{freeKind === "ok" ? `Свободно ${item.free} ${plural(item.free, "каюта", "каюты", "кают")}` : cabinsText(item.free)}
            </span>
          )}
        </div>
        <div className="cruise-card__actions">
          {/* Заявка прямо из выдачи: модалка с этим круизом (lib/cruiseLead.ts, уровень card). */}
          <CruiseLeadButton
            className="cruise-card__lead"
            label={`Оставить заявку: ${title}, ${range}`}
            context={{ level: "card", cruiseId: item.id, title: item.title || title, route: title, start: item.start, days: item.days, ship: item.ship ? { name: item.ship.name, stars: item.ship.stars } : undefined, sea: item.sea, price: item.price, photo }}
          >
            Заявка
          </CruiseLeadButton>
          <Link className="cruise-card__go" href={href} aria-label={`Подробнее: ${title}, ${range}`}>
            <span className="cruise-card__go-label" aria-hidden="true">Подробнее</span>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>
          </Link>
        </div>
      </div>
    </article>
  );
}
