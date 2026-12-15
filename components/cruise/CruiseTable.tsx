"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import Price from "@/components/cruise/Price";
import { dateRange, daysText, plural } from "@/lib/cruises/format";
import { cruisePath } from "@/lib/cruises/landings";
import type { Filters, Sort } from "@/lib/cruises/filters";
import { cancelWarm, warmCruise } from "@/lib/cruises/warm";
import type { CardItem } from "./CruiseCard";
import CruiseDatePopover from "./CruiseDatePopover";
import SelectField from "./SelectField";
import Stars from "./Stars";

/* Табличный вид выдачи: строка на заезд (склеенные даты — подписью «ещё N дат»). Заголовки «Отправление», «Дней», «Цена»
   сортируют (повторное нажатие меняет направление), под заголовками фильтры колонок. Фильтры и сортировка — те же поля
   Filters, что у панели поиска: работают по всему каталогу, а не по видимой странице, и попадают в адрес. */

const DAY_RANGES = [
  { value: "", label: "Любая", min: undefined, max: undefined },
  { value: "2-4", label: "2–4", min: 2, max: 4 },
  { value: "5-7", label: "5–7", min: 5, max: 7 },
  { value: "8-14", label: "8–14", min: 8, max: 14 },
  { value: "15-", label: "от 15", min: 15, max: undefined },
] as const;

/* Поле фильтра с задержкой: выдача пересчитывается, когда человек перестал печатать. */
function TextFilter({ value, onChange, label, placeholder, numeric = false }: {
  value: string; onChange: (v: string) => void; label: string; placeholder: string; numeric?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const t = setTimeout(() => onChange(draft), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  return (
    <input className="cat-table__filter" type={numeric ? "number" : "search"} inputMode={numeric ? "numeric" : undefined} min={numeric ? 0 : undefined}
      step={numeric ? 1000 : undefined} aria-label={label} placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} />
  );
}

function SortHead({ label, asc, desc, sort, onSort }: { label: string; asc: Sort; desc?: Sort; sort: Sort; onSort: (s: Sort) => void }) {
  const dir = sort === asc ? "ascending" : sort === desc ? "descending" : undefined;
  const next = dir === "ascending" && desc ? desc : asc;
  return (
    <button type="button" className="cat-table__sort" data-dir={dir} onClick={() => onSort(next)}
      aria-label={`${label}: сортировать${next === desc ? " по убыванию" : " по возрастанию"}`}>
      {label}
      {/* Двойная стрелка — колонка не выбрана; одна вверх или вниз — текущее направление. */}
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d={dir === "ascending" ? "M3 7.5 6 4.5l3 3" : dir === "descending" ? "M3 4.5 6 7.5l3-3" : "M3 4.5 6 1.5l3 3M3 7.5l3 3 3-3"} /></svg>
    </button>
  );
}

export default function CruiseTable({ items, filters, onChange, disabled }: {
  items: CardItem[]; filters: Filters; onChange: (patch: Partial<Filters>) => void; disabled: boolean;
}) {
  const sort = filters.sort;
  const onSort = (s: Sort) => onChange({ sort: s });
  const dayValue = DAY_RANGES.find((r) => r.min === filters.daysMin && r.max === filters.daysMax)?.value ?? "custom";
  const customLabel = filters.daysMin != null && filters.daysMax != null ? `${filters.daysMin}–${filters.daysMax}`
    : filters.daysMin != null ? `от ${filters.daysMin}` : `до ${filters.daysMax}`;
  const dayOptions = dayValue === "custom" ? [...DAY_RANGES, { value: "custom", label: customLabel }] : [...DAY_RANGES];
  const ariaSort = (asc: Sort, desc?: Sort) => (sort === asc ? "ascending" : sort === desc ? "descending" : undefined);

  return (
    <div className="cat-table-wrap">
      <table className="cat-table">
        <thead>
          <tr>
            <th scope="col" aria-sort={ariaSort("date")}><SortHead label="Отправление" asc="date" sort={sort} onSort={onSort} /></th>
            <th scope="col" aria-sort={ariaSort("days", "days-desc")}><SortHead label="Дней" asc="days" desc="days-desc" sort={sort} onSort={onSort} /></th>
            <th scope="col">Маршрут</th>
            <th scope="col">Теплоход</th>
            <th scope="col" aria-sort={ariaSort("price", "price-desc")} className="cat-table__num"><SortHead label="Цена" asc="price" desc="price-desc" sort={sort} onSort={onSort} /></th>
            <th scope="col" className="cat-table__num">Каюты</th>
            <th scope="col"><span className="visually-hidden">Открыть</span></th>
          </tr>
          <tr className="cat-table__filters">
            <td />
            <td className="cat-table__duration">
              <SelectField table label="Фильтр по длительности" disabled={disabled} value={dayValue} options={dayOptions}
                onChange={(value) => {
                  const range = DAY_RANGES.find((entry) => entry.value === value);
                  if (range) onChange({ daysMin: range.min, daysMax: range.max });
                }} />
            </td>
            <td><TextFilter label="Фильтр по маршруту" placeholder="Город или место" value={filters.routeText ?? ""} onChange={(v) => onChange({ routeText: v.trim() || undefined })} /></td>
            <td><TextFilter label="Фильтр по теплоходу" placeholder="Название" value={filters.shipText ?? ""} onChange={(v) => onChange({ shipText: v.trim() || undefined })} /></td>
            <td><TextFilter numeric label="Цена до, ₽ за человека" placeholder="до, ₽" value={filters.priceMax != null ? String(filters.priceMax) : ""} onChange={(v) => onChange({ priceMax: v ? Number(v) : undefined })} /></td>
            <td />
            <td />
          </tr>
        </thead>
        <tbody>
          {/* Пустой результат показываем строкой, а не заменой таблицы: иначе пропали бы поля фильтров, которыми его и сузили. */}
          {!items.length && <tr><td colSpan={7} className="cat-table__empty">Подходящих круизов нет. Измените фильтры в колонках или под поиском.</td></tr>}
          {items.map((it) => {
            const href = cruisePath(it.id);
            const range = dateRange(it.start, it.days);
            return (
              <tr key={it.id} onPointerEnter={() => warmCruise(it.id)} onPointerLeave={() => cancelWarm(it.id)}>
                <td className="cat-table__date">
                  {it.dates && it.dates > 1 && it.alt?.length ? (
                    <CruiseDatePopover table range={range} days={it.days} cruiseId={it.id} total={it.dates}
                      alternatives={it.alt} more={`${it.dates - 1} ${plural(it.dates - 1, "дата", "даты", "дат")}`} />
                  ) : (
                    <>
                      {range}
                      {it.dates && it.dates > 1 && <span className="cat-table__extra-dates">ещё {it.dates - 1} {plural(it.dates - 1, "дата", "даты", "дат")}</span>}
                    </>
                  )}
                </td>
                <td>{it.days}</td>
                <td className="cat-table__route"><Link href={href}>{it.title || it.route || it.city}</Link>{it.title && <small>{it.route}</small>}</td>
                <td className="cat-table__ship">
                  {it.ship ? <>{it.ship.name}{it.ship.stars ? <Stars n={it.ship.stars} /> : null}</> : "—"}
                </td>
                <td className="cat-table__num cat-table__price">
                  {it.discount > 0 && it.discount < 100 && <span className="cat-table__disc">−{it.discount}%</span>}
                  от <Price value={it.price} />
                </td>
                <td className="cat-table__num">{it.sea ? "—" : it.free}</td>
                <td className="cat-table__go">
                  <Link href={href} aria-label={`Открыть круиз: ${it.route}, ${range}, ${daysText(it.days)}`}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
