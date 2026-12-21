"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EMPTY, filterError, MIN_CRUISE_DAYS, MAX_CRUISE_DAYS, type Filters } from "@/lib/cruises/filters";
import type { ClientDict as Dict } from "@/lib/cruises/server";
import { daysText, plural, starsText } from "@/lib/cruises/format";
import type { Result } from "./CatalogApp";
import DatePicker, { type DayStats } from "./DatePicker";
import Stars, { StarIcon } from "./Stars";
import { flagCodeForCountry } from "@/lib/countries.mjs";
import { withBasePath } from "@/lib/basePath";

type Key = "city" | "river" | "ship" | "point" | "operator";
type Choice = { id: number; name: string; key: Key; hint: string; country?: string };
const normalize = (s: string | null | undefined) => (s ?? "").toLocaleLowerCase("ru").replace(/ё/g, "е").trim();

function DurationPicker({value,onChange}:{value:Filters;onChange:(patch:Partial<Filters>)=>void}) {
  const [min,setMin]=useState(String(value.daysMin ?? MIN_CRUISE_DAYS));
  const [max,setMax]=useState(String(value.daysMax ?? MAX_CRUISE_DAYS));
  useEffect(() => {
    setMin((current) => value.daysMin?.toString() ?? (current === "" ? "" : String(MIN_CRUISE_DAYS)));
    setMax((current) => value.daysMax?.toString() ?? (current === "" ? "" : String(MAX_CRUISE_DAYS)));
  }, [value.daysMin, value.daysMax]);
  // Крайние значения видны в полях, но не добавляют новые ограничения к выдаче.
  const minDays = min ? Number(min) : undefined;
  const maxDays = max ? Number(max) : undefined;
  const daysMin = minDays === MIN_CRUISE_DAYS && value.daysMin !== MIN_CRUISE_DAYS ? undefined : minDays;
  const daysMax = maxDays === MAX_CRUISE_DAYS && value.daysMax !== MAX_CRUISE_DAYS ? undefined : maxDays;
  const draft = { ...value, daysMin, daysMax };
  const error=filterError(draft)||([min,max].some(v=>v&&!Number.isInteger(Number(v)))?"Укажите целое число дней.":null);
  /* Живое применение: пока срок введён верно, выдача и счётчики обновляются сами, без кнопки. */
  useEffect(()=>{
    if(error||(draft.daysMin===value.daysMin&&draft.daysMax===value.daysMax))return;
    const t=setTimeout(()=>onChange({daysMin:draft.daysMin,daysMax:draft.daysMax}),300);
    return()=>clearTimeout(t);
  },[min,max,error]);
  const close=(button:HTMLElement)=>{const details=button.closest("details");if(details){details.open=false;details.querySelector("summary")?.focus();}};
  return <div className="duration-picker">
    <p className="filter-panel-title">На сколько дней?</p>
    <div className="filter-quick-choices">{[[2,4,"2–4 дня"],[5,7,"5–7 дней"],[8,14,"8–14 дней"]].map(([a,b,label])=><button key={a} type="button" className={value.daysMin===a&&value.daysMax===b?"is-selected":""} aria-pressed={value.daysMin===a&&value.daysMax===b} onClick={e=>{onChange({daysMin:Number(a),daysMax:Number(b)});close(e.currentTarget);}}>{label}</button>)}</div>
    <div className="cat-row"><label><span>Дней от</span><input className="inp" type="number" min={MIN_CRUISE_DAYS} max={MAX_CRUISE_DAYS} step={1} inputMode="numeric" value={min} onChange={e=>setMin(e.target.value)} /></label><label><span>Дней до</span><input className="inp" type="number" min={MIN_CRUISE_DAYS} max={MAX_CRUISE_DAYS} step={1} inputMode="numeric" value={max} onChange={e=>setMax(e.target.value)} /></label></div>
    {error&&<p className="field__err" role="alert">{error}</p>}
    <div className="filter-panel-actions"><button type="button" className="btn btn-sm btn-quiet" onClick={e=>{onChange({daysMin:undefined,daysMax:undefined});close(e.currentTarget);}}>Любая</button><button type="button" className="btn btn-sm" disabled={!!error} onClick={e=>{onChange({daysMin:draft.daysMin,daysMax:draft.daysMax});close(e.currentTarget);}}>Применить</button></div>
  </div>;
}

function ChoiceList({ rows, selected, counts, onChange, title, groupByCountry = false }: {
  rows: { id: number; name: string; stars?: number; country?: string }[]; selected: number[]; counts: Record<number, number>; onChange: (ids: number[]) => void; title: string; groupByCountry?: boolean;
}) {
  const [q, setQ] = useState("");
  /* Класс судна (только в списке «Теплоход», где у строк есть звёзды): сужает список, сам в выдачу не уходит. 0 — все классы. */
  const [cls, setCls] = useState(0);
  const classes = useMemo(() => [...new Set(rows.map(r => r.stars ?? 0).filter(Boolean))].sort((a, b) => b - a), [rows]);
  /* Сначала то, где есть заезды, дальше по алфавиту: пустые строки внизу и приглушены. */
  const list = useMemo(() => rows.filter(r => !!r.name).sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name, "ru")), [rows, counts]);
  /* Живой поиск: список пересобирается на каждый символ. Слова запроса ищутся в любом порядке по началам слов
     («нов ниж» находит «Нижний Новгород»), совпадения с начала названия идут первыми, затем по числу заездов. */
  const tokens = normalize(q).split(/[^a-zа-я0-9]+/).filter(Boolean);
  const visible = useMemo(() => {
    const pool = cls ? list.filter(r => r.stars === cls) : list;
    if (!tokens.length) return pool;
    const rank = (name: string) => {
      const n = normalize(name), words = n.split(/[^a-zа-я0-9]+/).filter(Boolean);
      if (!tokens.every(t => words.some(w => w.startsWith(t)) || n.includes(t))) return -1;
      return n.startsWith(tokens[0]) ? 0 : tokens.every(t => words.some(w => w.startsWith(t))) ? 1 : 2;
    };
    return pool.map(r => ({ r, k: rank(r.name) })).filter(x => x.k >= 0)
      .sort((a, b) => a.k - b.k || (counts[b.r.id] ?? 0) - (counts[a.r.id] ?? 0) || a.r.name.localeCompare(b.r.name, "ru")).map(x => x.r);
  }, [list, tokens.join(" "), counts, cls]);
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id]);
  const rowButton = (r: (typeof visible)[number]) => <button type="button" key={r.id} className={`filter-choice${selected.includes(r.id) ? " is-selected" : ""}${!(counts[r.id] ?? 0) && !selected.includes(r.id) ? " is-empty" : ""}`} disabled={!(counts[r.id] ?? 0) && !selected.includes(r.id)} aria-label={r.stars ? `${r.name}, ${starsText(r.stars)}` : r.name} aria-pressed={selected.includes(r.id)} onClick={() => toggle(r.id)}>
    <span className="filter-choice__box" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m4 10 4 4 8-8"/></svg></span><span>{r.name}{r.stars ? <Stars n={r.stars} /> : null}</span><small>{counts[r.id] ?? 0}</small>
  </button>;
  const countryGroups = groupByCountry
    ? [...visible.reduce((map, r) => {
        const country = r.country || "Другие";
        const list = map.get(country) || [];
        list.push(r);
        map.set(country, list);
        return map;
      }, new Map<string, typeof visible>())]
        .sort(([a, x], [b, y]) => x.reduce((n, r) => n + (counts[r.id] ?? 0), 0) - y.reduce((n, r) => n + (counts[r.id] ?? 0), 0) || a.localeCompare(b, "ru"))
        .reverse()
    : [];
  return <><label className="filter-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><span className="visually-hidden">Поиск: {title.toLowerCase()}</span><input className="inp" type="search" autoComplete="off" placeholder="Найти в списке" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (tokens.length && visible[0]) { toggle(visible[0].id); setQ(""); } } }} /></label>
    {classes.length > 1 && <div className="filter-class" role="group" aria-label="Класс судна">
      <button type="button" aria-pressed={!cls} className={!cls ? "is-selected" : undefined} onClick={() => setCls(0)}>Все</button>
      {classes.map(n => <button key={n} type="button" aria-pressed={cls === n} aria-label={starsText(n)} className={cls === n ? "is-selected" : undefined} onClick={() => setCls(cls === n ? 0 : n)}>{n}<StarIcon /></button>)}
    </div>}
    {groupByCountry ? (
      <div className="filter-country-groups">
        {countryGroups.map(([country, items]) => (
          <div key={country} className="filter-country-group">
            <p className="filter-country-title"><img className="filter-country-flag" src={withBasePath(`/assets/flags/${(flagCodeForCountry(country) || "zz").toLowerCase()}.svg`)} alt="" width={20} height={14} decoding="async" />{country}</p>
            <div className="filter-choice-list">{items.map(rowButton)}</div>
          </div>
        ))}
      </div>
    ) : (
      <div className="filter-choice-list">{visible.map(rowButton)}</div>
    )}
    {!visible.length && <p className="cat-help">По этому запросу ничего не найдено.</p>}</>;
}

/* Выпадающий фильтр. Содержимое панели (списки городов, рек и судов на сотни строк, календарь) рендерится только пока она открыта:
   закрытые панели раньше лежали в HTML каждой страницы с поиском (154 строки выбора и календарь) и гидрировались зря. */
function Dropdown({ name, root, disabled, label, count, selectedLabel, onClear, children }: {
  name: string; root: React.RefObject<HTMLFormElement | null>; disabled: boolean; label: string; count: number;
  selectedLabel?: string; onClear?: () => void; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <details className={`cruise-filter${selectedLabel?" has-value":""}`} name={name} onToggle={e => {
    const current = e.currentTarget;
    setOpen(current.open);
    if (current.open) root.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(d => { if (d !== current) d.open = false; });
  }} onKeyDown={e => { if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); } }}>
    <summary aria-label={selectedLabel?`${label}: ${selectedLabel}`:label} title={selectedLabel||label} aria-disabled={disabled || undefined} onClick={e=>{if(disabled)e.preventDefault();}}>{selectedLabel&&<span className="visually-hidden">{label}</span>}<span className="cruise-filter__value">{selectedLabel||label}</span>{count > 1 && <span className="filter-selected-count">{count}</span>}<span className="caret" aria-hidden="true" />{selectedLabel && onClear && <button type="button" className="cruise-filter__clear" disabled={disabled} aria-label={`Сбросить: ${label}`} onClick={e => { e.preventDefault(); e.stopPropagation(); onClear(); }}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8m0-8-8 8" /></svg></button>}</summary>
    <div className="cruise-filter__panel">{open && children}</div>
  </details>;
}

export default function CruiseSearchPanel({ value, onChange, dict, result, today, disabled = false, onSearch, dayStats }: {
  value: Filters; onChange: (patch: Partial<Filters>) => void;
  dict: Dict; result: Result; today: string; disabled?: boolean; onSearch?: () => void; dayStats?: DayStats;
}) {
  const id = useId();
  const root = useRef<HTMLFormElement>(null);
  const waterLabel = value.sea === null ? "Река или море" : value.sea ? "Море" : "Река";
  const shipLabel = value.sea === null ? "Судно" : value.sea ? "Лайнер" : "Теплоход";
  const all = useMemo<Choice[]>(() => [
    ...dict.cities.map(r => ({ ...r, key: "city" as const, hint: "Город отправления" })),
    ...dict.rivers.map(r => ({ ...r, key: "river" as const, hint: waterLabel })),
    ...dict.ships.map(r => ({ ...r, key: "ship" as const, hint: shipLabel })),
    ...dict.points.map(r => ({ ...r, key: "point" as const, hint: "Порт по маршруту" })),
  ].filter(r => !!r.name), [dict, waterLabel, shipLabel]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) { root.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(d => d.open = false); }
    };
    document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close);
  }, []);
  /* Выбранное видно в самих кнопках фильтров (значение + крестик), отдельных чипов под строкой нет: они повторяли то же самое. */
  /* Даты в кнопке цифрами, коротко: «с 7.02», «7–14.02», «28.02 — 7.03». */
  const dmon = (iso: string) => `${Number(iso.slice(8))}.${iso.slice(5, 7)}`;
  const datesLabel = value.from && value.to
    ? (value.from.slice(0, 7) === value.to.slice(0, 7) ? `${Number(value.from.slice(8))}–${dmon(value.to)}` : `${dmon(value.from)} — ${dmon(value.to)}`)
    : value.from ? `с ${dmon(value.from)}` : value.to ? `до ${dmon(value.to)}` : undefined;
  const budgetLabel = value.priceMax != null ? `до ${value.priceMax.toLocaleString("ru-RU")} ₽` : undefined;
  const hasAny = ["city", "river", "ship", "point", "operator"].some((k) => value[k as Key].length > 0) || !!value.promotion?.length ||
    !!datesLabel || value.daysMin != null || value.daysMax != null || value.priceMax != null;
  const dropdown = (label: string, count: number, children: React.ReactNode, selectedLabel?: string, onClear?: () => void) =>
    <Dropdown name={`${id}-filters`} root={root} disabled={disabled} label={label} count={count} selectedLabel={selectedLabel} onClear={onClear}>{children}</Dropdown>;
  const facet = (label: string, key: "city" | "river" | "ship" | "operator", rows: { id: number; name: string; stars?: number; country?: string }[], groupByCountry = false) => dropdown(label, value[key].length, <ChoiceList rows={rows} selected={value[key]} counts={result.facets[key] ?? {}} title={label} groupByCountry={groupByCountry} onChange={ids => onChange({ [key]: ids })} />,rows.filter(r=>value[key].includes(r.id)).map(r=>r.name).filter(Boolean).join(", "), () => onChange({ [key]: [] }));
  const num = (v: string) => v ? Number(v) : undefined;
  const error = filterError(value);
  return <form className={`cruise-search${onSearch ? " cruise-search--home" : ""}`} ref={root} role="search" aria-label="Поиск и фильтры круизов" onSubmit={event => { event.preventDefault(); if (!error) onSearch?.(); }}>    <div className="cruise-search__frame">
    <fieldset className="cruise-search__filters" disabled={disabled}><legend className="visually-hidden">Параметры круиза</legend>
      {facet("Откуда", "city", dict.cities, true)}
      {dropdown("Даты", Number(!!value.from || !!value.to), <DatePicker from={value.from} to={value.to} today={today} stats={dayStats} onChange={({ from, to }) => onChange({ from, to })} />, datesLabel, () => onChange({ from: undefined, to: undefined }))}
      {dropdown("Длительность",0,<DurationPicker value={value} onChange={onChange}/>,value.daysMin!=null&&value.daysMax!=null?`${value.daysMin}–${daysText(value.daysMax)}`:value.daysMin!=null?`От ${value.daysMin} дней`:value.daysMax!=null?`До ${value.daysMax} дней`:undefined, () => onChange({ daysMin: undefined, daysMax: undefined }))}
      {facet(waterLabel, "river", dict.rivers)}
      {facet(shipLabel, "ship", dict.ships)}
      {dropdown("Бюджет", Number(value.priceMax != null), <label className="filter-budget"><span>Цена до, ₽/чел.</span><input className="inp" type="number" min={0} step={1000} placeholder="Без ограничения" value={value.priceMax ?? ""} onChange={e => onChange({priceMax:num(e.target.value)})} /></label>, budgetLabel, () => onChange({ priceMax: undefined }))}
    {onSearch ? (
      <div className="cruise-search__action">
        <button className="btn" type="submit" disabled={disabled || !!error}>
          Найти
        </button>
      </div>
    ) : <output className="cruise-search__count" aria-live="polite" aria-atomic="true">Найдено: <b>{result.count.toLocaleString("ru-RU")}</b></output>}
    </fieldset>
    </div>
    {error && <p id={`${id}-error`} className="field__err" role="alert">{error}</p>}
    {hasAny && <button className="cruise-search__reset" type="button" disabled={disabled} onClick={() => onChange({...EMPTY})}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8m0-8-8 8" /></svg>Сбросить всё</button>}
  </form>;
}
