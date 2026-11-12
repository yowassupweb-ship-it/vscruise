"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EMPTY, filterError, type Filters } from "@/lib/cruises/filters";
import type { Dict } from "@/lib/cruises/server";
import { dateShort, daysText, plural } from "@/lib/cruises/format";
import type { Result } from "./CatalogApp";

type Key = "city" | "river" | "ship" | "point";
type Choice = { id: number; name: string; key: Key; hint: string };
const normalize = (s: string | null | undefined) => (s ?? "").toLocaleLowerCase("ru").replace(/ё/g, "е").trim();

function DurationPicker({value,onChange}:{value:Filters;onChange:(patch:Partial<Filters>)=>void}) {
  const [min,setMin]=useState(value.daysMin?.toString()??"");
  const [max,setMax]=useState(value.daysMax?.toString()??"");
  useEffect(()=>{setMin(value.daysMin?.toString()??"");setMax(value.daysMax?.toString()??"");},[value.daysMin,value.daysMax]);
  const draft={...value,daysMin:min?Number(min):undefined,daysMax:max?Number(max):undefined};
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
    <p className="duration-picker__label">Или укажите свой срок</p>
    <div className="cat-row"><label><span>Дней от</span><input className="inp" type="number" min={1} max={60} step={1} inputMode="numeric" value={min} onChange={e=>setMin(e.target.value)} /></label><label><span>Дней до</span><input className="inp" type="number" min={1} max={60} step={1} inputMode="numeric" value={max} onChange={e=>setMax(e.target.value)} /></label></div>
    {error&&<p className="field__err" role="alert">{error}</p>}
    <div className="filter-panel-actions"><button type="button" className="btn btn-quiet" onClick={e=>{onChange({daysMin:undefined,daysMax:undefined});setMin("");setMax("");close(e.currentTarget);}}>Любая</button><button type="button" className="btn" disabled={!!error} onClick={e=>{onChange({daysMin:draft.daysMin,daysMax:draft.daysMax});close(e.currentTarget);}}>Применить</button></div>
  </div>;
}

function ChoiceList({ rows, selected, counts, onChange, title }: {
  rows: { id: number; name: string }[]; selected: number[]; counts: Record<number, number>; onChange: (ids: number[]) => void; title: string;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => rows.filter(r => !!r.name).sort((a, b) => a.name.localeCompare(b.name, "ru")), [rows]);
  /* Живой поиск: список пересобирается на каждый символ. Слова запроса ищутся в любом порядке по началам слов
     («нов ниж» находит «Нижний Новгород»), совпадения с начала названия идут первыми, затем по числу заездов. */
  const tokens = normalize(q).split(/[^a-zа-я0-9]+/).filter(Boolean);
  const visible = useMemo(() => {
    if (!tokens.length) return list;
    const rank = (name: string) => {
      const n = normalize(name), words = n.split(/[^a-zа-я0-9]+/).filter(Boolean);
      if (!tokens.every(t => words.some(w => w.startsWith(t)) || n.includes(t))) return -1;
      return n.startsWith(tokens[0]) ? 0 : tokens.every(t => words.some(w => w.startsWith(t))) ? 1 : 2;
    };
    return list.map(r => ({ r, k: rank(r.name) })).filter(x => x.k >= 0)
      .sort((a, b) => a.k - b.k || (counts[b.r.id] ?? 0) - (counts[a.r.id] ?? 0) || a.r.name.localeCompare(b.r.name, "ru")).map(x => x.r);
  }, [list, tokens.join(" "), counts]);
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id]);
  return <><label className="filter-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><span className="visually-hidden">Поиск: {title.toLowerCase()}</span><input className="inp" type="search" autoComplete="off" placeholder="Найти в списке" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (tokens.length && visible[0]) { toggle(visible[0].id); setQ(""); } } }} /></label>
    <div className="filter-choice-list">{visible.map(r => <button type="button" key={r.id} className={`filter-choice${selected.includes(r.id) ? " is-selected" : ""}`} aria-label={r.name} aria-pressed={selected.includes(r.id)} onClick={() => toggle(r.id)}>
      <span>{r.name}</span><small>{counts[r.id] ?? 0}</small><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>
    </button>)}{!visible.length && <p className="cat-help">По этому запросу ничего не найдено.</p>}</div></>;
}

export default function CruiseSearchPanel({ value, onChange, dict, result, today, disabled = false }: {
  value: Filters; onChange: (patch: Partial<Filters>) => void;
  dict: Dict; result: Result; today: string; disabled?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLFormElement>(null);
  const all = useMemo<Choice[]>(() => [
    ...dict.cities.map(r => ({ ...r, key: "city" as const, hint: "Город отправления" })),
    ...dict.rivers.map(r => ({ ...r, key: "river" as const, hint: value.sea ? "Море" : "Река" })),
    ...dict.ships.map(r => ({ ...r, key: "ship" as const, hint: value.sea ? "Лайнер" : "Теплоход" })),
    ...dict.points.map(r => ({ ...r, key: "point" as const, hint: "Порт по маршруту" })),
  ].filter(r => !!r.name), [dict, value.sea]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) { root.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(d => d.open = false); }
    };
    document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close);
  }, []);
  const chips: { key: string; label: string; remove: () => void }[] = [];
  for (const key of ["city", "river", "ship", "point"] as const) for (const v of value[key]) chips.push({ key: `${key}-${v}`, label: all.find(r => r.key === key && r.id === v)?.name ?? String(v), remove: () => onChange({ [key]: value[key].filter(n => n !== v) }) });
  if (value.from || value.to) chips.push({key:"dates", label:value.from && value.to ? `${dateShort(value.from)} — ${dateShort(value.to)}` : value.from ? `С ${dateShort(value.from)}` : `До ${dateShort(value.to!)}`, remove:()=>onChange({from:undefined,to:undefined})});
  if (value.daysMin != null || value.daysMax != null) chips.push({key:"duration",label:value.daysMin != null && value.daysMax != null ? `${value.daysMin}–${daysText(value.daysMax)}` : value.daysMin != null ? `От ${value.daysMin} дней` : `До ${value.daysMax} дней`,remove:()=>onChange({daysMin:undefined,daysMax:undefined})});
  if (value.priceMax != null) chips.push({key:"price",label:`До ${value.priceMax.toLocaleString("ru-RU")} ₽/чел.`,remove:()=>onChange({priceMax:undefined})});
  const dropdown = (label: string, count: number, children: React.ReactNode, selectedLabel?:string) => <details className={`cruise-filter${selectedLabel?" has-value":""}`} name={`${id}-filters`} onToggle={e => {
    if (e.currentTarget.open) { const current = e.currentTarget; root.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(d => { if (d !== current) d.open = false; }); }
  }} onKeyDown={e => { if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); } }}>
    <summary aria-label={selectedLabel?`${label}: ${selectedLabel}`:label} title={selectedLabel||label} aria-disabled={disabled || undefined} onClick={e=>{if(disabled)e.preventDefault();}}>{selectedLabel&&<span className="visually-hidden">{label}</span>}<span className="cruise-filter__value">{selectedLabel||label}</span>{count > 1 && <span className="filter-selected-count">{count}</span>}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg></summary>
    <div className="cruise-filter__panel">{children}</div>
  </details>;
  const facet = (label: string, key: "city" | "river" | "ship", rows: { id: number; name: string }[]) => dropdown(label, value[key].length, <ChoiceList rows={rows} selected={value[key]} counts={result.facets[key]} title={label} onChange={ids => onChange({ [key]: ids })} />,rows.filter(r=>value[key].includes(r.id)).map(r=>r.name).filter(Boolean).join(", "));
  const num = (v: string) => v ? Number(v) : undefined;
  const error = filterError(value);
  return <form className="cruise-search" ref={root} role="search" aria-label="Поиск и фильтры круизов" onSubmit={e => e.preventDefault()}>    <div className="cruise-search__frame">
    <fieldset className="cruise-search__filters" disabled={disabled}><legend className="visually-hidden">Параметры круиза</legend>
      {facet("Откуда", "city", dict.cities)}
      {dropdown("Даты", Number(!!value.from || !!value.to), <div className="filter-date-fields"><label><span>Отправление с</span><input className="inp" type="date" min={today} max={value.to || undefined} value={value.from ?? ""} onChange={e => onChange({ from: e.target.value || undefined })} /></label><label><span>Отправление по</span><input className="inp" type="date" min={value.from || today} value={value.to ?? ""} onChange={e => onChange({ to: e.target.value || undefined })} /></label></div>)}
      {dropdown("Длительность",0,<DurationPicker value={value} onChange={onChange}/>,value.daysMin!=null&&value.daysMax!=null?`${value.daysMin}–${daysText(value.daysMax)}`:value.daysMin!=null?`От ${value.daysMin} дней`:value.daysMax!=null?`До ${value.daysMax} дней`:undefined)}
      {facet("Река", "river", dict.rivers)}
      {facet("Теплоход", "ship", dict.ships)}
      {dropdown("Бюджет", Number(value.priceMax != null), <label className="filter-budget"><span>Цена до, ₽/чел.</span><input className="inp" type="number" min={0} step={1000} placeholder="Без ограничения" value={value.priceMax ?? ""} onChange={e => onChange({priceMax:num(e.target.value)})} /></label>)}
    <output className="cruise-search__count" aria-live="polite" aria-atomic="true">Найдено <b>{result.count.toLocaleString("ru-RU")}</b> {plural(result.count,"заезд","заезда","заездов")}</output>
    </fieldset>
    </div>
    {error && <p id={`${id}-error`} className="field__err" role="alert">{error}</p>}
    {chips.length > 0 && <div className="cruise-search__selected" aria-label="Выбранные условия">{chips.map(chip => <button key={chip.key} type="button" className="cruise-chip" disabled={disabled} onClick={chip.remove} aria-label={`Убрать условие: ${chip.label}`}>{chip.label}<span aria-hidden="true">×</span></button>)}<button className="cruise-search__reset" type="button" disabled={disabled} onClick={() => onChange({...EMPTY})}>Сбросить всё</button></div>}
  </form>;
}
