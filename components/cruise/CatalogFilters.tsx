"use client";

import { useId, useMemo, useState } from "react";
import type { Dict } from "@/lib/cruises/server";
import { filterError, type Filters } from "@/lib/cruises/filters";
import type { Result } from "./CatalogApp";

function Facet({ title, rows, selected, counts, onChange }: {
  title: string; rows: { id: number; name: string }[]; selected: number[];
  counts: Record<number, number>; onChange: (ids: number[]) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const ordered = useMemo(() => [...rows].sort((a, b) => a.name.localeCompare(b.name, "ru")), [rows]);
  const remaining = ordered.filter((r) => !selected.includes(r.id) && r.name.toLocaleLowerCase("ru").includes(query.toLocaleLowerCase("ru").trim()));
  const visible = query || expanded ? remaining : remaining.slice(0, 6);
  const checkbox = (r: { id: number; name: string }) => <label key={r.id} className="cat-check">
    <input type="checkbox" checked={selected.includes(r.id)} onChange={() => onChange(selected.includes(r.id) ? selected.filter((v) => v !== r.id) : [...selected, r.id])} />
    <span>{r.name}</span><span className="cat-check__count">{counts[r.id] ?? 0}</span>
  </label>;
  return <fieldset className="cat-facet"><legend>{title}</legend>
    {ordered.filter((r) => selected.includes(r.id)).map(checkbox)}
    {rows.length > 6 && <><label className="visually-hidden" htmlFor={id}>Поиск: {title.toLowerCase()}</label><input id={id} className="inp" type="search" value={query} placeholder="Найти в списке" onChange={(e) => setQuery(e.target.value)} /></>}
    <div className="cat-options" id={`${id}-options`}>{visible.map(checkbox)}</div>
    {!remaining.length && query && <p className="cat-help">{selected.length ? "Других вариантов не найдено. Измените запрос." : "Ничего не найдено. Измените запрос."}</p>}
    {!query && remaining.length > 6 && <button type="button" className="cat-text-button" aria-expanded={expanded} aria-controls={`${id}-options`} onClick={() => setExpanded((v) => !v)}>{expanded ? "Свернуть список" : `Все варианты (${remaining.length})`}</button>}
  </fieldset>;
}

export default function CatalogFilters({ value, onChange, dict, result, today, disabled = false }: {
  value: Filters; onChange: (patch: Partial<Filters>) => void; dict: Dict; result: Result; today: string; disabled?: boolean;
}) {
  const id = useId();
  const num = (v: string) => v ? Number(v) : undefined;
  const facet = (title: string, key: "city" | "river" | "ship", rows: { id: number; name: string }[]) => <Facet title={title} rows={rows} selected={value[key]} counts={result.facets[key]} onChange={(ids) => onChange({ [key]: ids })} />;
  return <fieldset className="cat-filter-fields" disabled={disabled}>
    <legend className="visually-hidden">Условия поиска круиза</legend>
    {filterError(value) && <p className="field__err" role="alert">{filterError(value)}</p>}
    {facet("Город отправления", "city", dict.cities)}
    <fieldset className="cat-facet"><legend>Даты отправления</legend>
      <label className="cat-help" htmlFor={`${id}-from`}>Не раньше</label><input id={`${id}-from`} className="inp" type="date" min={today} max={value.to || undefined} value={value.from ?? ""} onChange={(e) => onChange({ from: e.target.value || undefined })} />
      <label className="cat-help" htmlFor={`${id}-to`}>Не позже</label><input id={`${id}-to`} className="inp" type="date" min={value.from || today} value={value.to ?? ""} onChange={(e) => onChange({ to: e.target.value || undefined })} />
    </fieldset>
    <fieldset className="cat-facet"><legend>Длительность, дней</legend><div className="cat-row">
      <label className="field"><span className="cat-help">От</span><input className="inp" type="number" min={1} max={value.daysMax ?? 60} placeholder="1" value={value.daysMin ?? ""} onChange={(e) => onChange({ daysMin: num(e.target.value) })} /></label>
      <label className="field"><span className="cat-help">До</span><input className="inp" type="number" min={value.daysMin ?? 1} max={60} placeholder="60" value={value.daysMax ?? ""} onChange={(e) => onChange({ daysMax: num(e.target.value) })} /></label>
    </div></fieldset>
    <label className="cat-facet"><span className="cat-facet__title">Цена до, ₽/чел.</span><input className="inp" type="number" min={0} step={1000} placeholder="Любая" value={value.priceMax ?? ""} onChange={(e) => onChange({ priceMax: num(e.target.value) })} /></label>
    {facet(value.sea ? "Море и регион" : "Река", "river", dict.rivers)}{facet(value.sea ? "Лайнер" : "Теплоход", "ship", dict.ships)}
  </fieldset>;
}
