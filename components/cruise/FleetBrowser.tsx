"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";

import { dateRu, plural, rubPerPerson, starsText } from "@/lib/cruises/format";
import CruisePhoto from "./CruisePhoto";
import SelectField from "./SelectField";
import Stars, { StarIcon } from "./Stars";

export type FleetShip = {
  id: number; name: string; stars: number; operator: string; photo?: string; href: string;
  sea: boolean; type: string; count: number; from?: number; next?: string; waters: string[];
};

const SORTS = [
  { value: "name", label: "По названию" },
  { value: "count", label: "Больше заездов" },
  { value: "price", label: "Сначала дешевле" },
  { value: "next", label: "Ближайший заезд" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

const norm = (s: string) => s.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();

/* Тип из API («Ледокол», «Лайнер», «Теплоход-пансионат») показываем плашкой, обычный «Теплоход» нет: страница и так про теплоходы. */
const PLAIN = new Set(["Теплоход"]);

function ShipCard({ ship, variant = "card", priority = false }: { ship: FleetShip; variant?: "card" | "feature"; priority?: boolean }) {
  return (
    <Link className={`fleet-card fleet-card--${variant}`} href={ship.href}>
      <span className="fleet-card__media">
        <CruisePhoto src={ship.photo} alt={`${ship.type || "Теплоход"} «${ship.name}»`} sizes={variant === "feature" ? "(max-width: 700px) 100vw, 640px" : "(max-width: 700px) 50vw, 300px"} priority={priority} />
        {ship.type && !PLAIN.has(ship.type) && <span className="fleet-card__kind">{ship.type}</span>}
      </span>
      <span className="fleet-card__body">
        <b>{ship.name}</b>
        <Stars n={ship.stars} total={5} />
        {ship.waters.length > 0 && <small className="fleet-card__waters">{ship.waters.join(", ")}</small>}
        <span className="fleet-card__meta">
          <span>{ship.count.toLocaleString("ru-RU")} {plural(ship.count, "заезд", "заезда", "заездов")}</span>
          {ship.from ? <span>от {rubPerPerson(ship.from)}</span> : null}
        </span>
        {ship.next && <small className="fleet-card__next">Ближайший: {dateRu(ship.next, false)}</small>}
      </span>
    </Link>
  );
}

export default function FleetBrowser({ ships }: { ships: FleetShip[] }) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [stars, setStars] = useState(0);
  const [sort, setSort] = useState<Sort>("name");

  const classes = useMemo(() => [...new Set(ships.map((s) => s.stars).filter(Boolean))].sort((a, b) => b - a), [ships]);

  const list = useMemo(() => {
    const q = norm(query);
    const rows = ships.filter((s) => (!q || norm(s.name).includes(q) || norm(s.operator).includes(q)) && (!stars || s.stars === stars));
    const by: Record<Sort, (a: FleetShip, b: FleetShip) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, "ru"),
      count: (a, b) => b.count - a.count || a.name.localeCompare(b.name, "ru"),
      price: (a, b) => (a.from ?? Infinity) - (b.from ?? Infinity) || a.name.localeCompare(b.name, "ru"),
      next: (a, b) => (a.next ?? "9").localeCompare(b.next ?? "9") || a.name.localeCompare(b.name, "ru"),
    };
    return [...rows].sort(by[sort]);
  }, [ships, query, stars, sort]);

  /* «Чаще выбирают»: три судна с самым большим числом заездов и фото. Стоят всегда, поиск и фильтр их не прячут:
     иначе страница прыгает вверх при каждом нажатии. */
  const top = useMemo(() => [...ships].filter((s) => s.photo && s.type === "Теплоход").sort((a, b) => b.count - a.count).slice(0, 3), [ships]);

  return (
    <>
      {top.length === 3 && (
        <section className="fleet-top" aria-label="Чаще выбирают">
          <div className="fleet-top__grid">
            {top.map((s, i) => <ShipCard key={s.id} ship={s} variant="feature" priority={i === 0} />)}
          </div>
        </section>
      )}

      <section className="fleet-all" aria-label="Все суда">
        <div className="fleet-bar">
          <div className="fleet-search">
            <label className="visually-hidden" htmlFor={searchId}>Найти судно</label>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
            <input id={searchId} className="inp" type="search" autoComplete="off" placeholder="Название судна или компания" value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); } }} />
            {query && (
              <button type="button" className="fleet-search__clear" aria-label="Очистить поиск" onClick={() => { setQuery(""); document.getElementById(searchId)?.focus(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
              </button>
            )}
          </div>
          {/* Класс — сегменты «Любой / 5 звёзд / 4…»: цифра и одна звезда вместо ряда звёзд, панель в одну строку. */}
          <div className="fleet-class" role="group" aria-label="Класс судна">
            <button type="button" aria-pressed={stars === 0} onClick={() => setStars(0)}>Любой</button>
            {classes.map((n) => (
              <button key={n} type="button" aria-pressed={stars === n} aria-label={starsText(n)} onClick={() => setStars(stars === n ? 0 : n)}>
                {n}<StarIcon />
              </button>
            ))}
          </div>
          <div className="fleet-bar__right">
            <div className="cat__sort">
              <span>Сортировка:</span>
              <SelectField label="Сортировка" value={sort} onChange={(v) => setSort(v as Sort)} options={SORTS.map((s) => ({ value: s.value, label: s.label }))} />
            </div>
          </div>
        </div>

        <p className="fleet-count" aria-live="polite">{list.length} {plural(list.length, "судно", "судна", "судов")}</p>

        {list.length ? (
          <div className="fleet-grid">
            {list.map((s) => <ShipCard key={s.id} ship={s} />)}
          </div>
        ) : (
          <div className="panel cat__empty">
            <h2>Таких судов нет</h2>
            <p>Измените название или уберите фильтр по классу.</p>
            <button className="btn" type="button" onClick={() => { setQuery(""); setStars(0); }}>Сбросить</button>
          </div>
        )}
      </section>
    </>
  );
}
