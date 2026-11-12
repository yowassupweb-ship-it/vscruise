"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { loadCatalog, type Catalog } from "@/lib/lightspeed/catalogClient";
import { EMPTY, PAGE_SIZE, fromParams, toParams, toQuery, withPreset, type Filters } from "@/lib/cruises/filters";
import type { Dict } from "@/lib/cruises/server";
import CruiseSearchPanel from "./CruiseSearchPanel";
import CruiseCard, { type CardItem } from "./CruiseCard";
import SelectField from "./SelectField";

export type Result = { count: number; items: CardItem[]; facets: { city: Record<number, number>; ship: Record<number, number>; river: Record<number, number>; point: Record<number, number> }; price: { min: number; max: number } | null };
type Props = { basePath: string; preset: Partial<Filters>; dict: Dict; initial: Result; initialFilters: Filters; today: string };
function pageHref(base: string, f: Filters, preset: Partial<Filters>, page: number) {
  const qs = toParams(f, preset); if (page > 1) qs.set("page", String(page));
  return qs.size ? `${base}?${qs}` : base;
}
export default function CatalogApp({ basePath, preset, dict, initial, initialFilters, today }: Props) {
  const [filters, setFilters] = useState(initialFilters);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true; setStatus("loading");
    loadCatalog().then(c => { if (live) { setCatalog(c); setStatus(c ? "ready" : "error"); } }).catch(() => { if (live) setStatus("error"); });
    return () => { live = false; };
  }, [attempt]);
  useEffect(() => {
    const back = () => setFilters(fromParams(new URLSearchParams(location.search)));
    window.addEventListener("popstate", back); return () => window.removeEventListener("popstate", back);
  }, []);
  useEffect(() => { if (catalog) history.replaceState(null, "", pageHref(basePath, filters, preset, filters.page)); }, [catalog, filters, preset, basePath]);
  useEffect(()=>{try{sessionStorage.setItem('cruise-last-listing',pageHref(basePath,filters,preset,filters.page))}catch{}},[basePath,filters,preset]);
  const result = useMemo(() => catalog ? catalog.search(toQuery(withPreset(filters, preset), today)) as Result : initial, [catalog, filters, preset, today, initial]);
  const photoOf = useMemo(() => new Map(dict.ships.map(s => [s.id, s.photo])), [dict]);
  const set = (patch: Partial<Filters>) => setFilters(f => ({ ...f, ...patch, page: 1 }));
  const pages = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
  const changePage = (e: React.MouseEvent, page: number) => {
    if (!catalog || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); setFilters(f => ({ ...f, page })); document.getElementById("catalog-results")?.scrollIntoView({ block: "start" });
  };
  return <div className="cat cruise-catalog">
    <CruiseSearchPanel value={{ ...filters, sea: preset.sea }} onChange={set} dict={dict} result={result} today={today} disabled={!catalog} />
    <section className="cat__list" id="catalog-results" aria-label="Найденные круизы">
      {status !== "ready" && <div className="catalog-status" role="status"><p>{status === "loading" ? "Подготавливаем фильтры. Круизы уже можно посмотреть." : "Фильтры не загрузились. Список круизов сохранён."}</p>{status === "error" && <button type="button" className="btn btn-outline" onClick={() => setAttempt(n => n + 1)}>Повторить загрузку</button>}</div>}
      <div className="cat__bar">
        <div className="cat__sort"><span id="sort-label">Сортировка</span><SelectField label="Сортировка" disabled={!catalog} value={filters.sort} onChange={value=>set({sort:value as Filters["sort"]})} options={[{value:"date",label:"По дате отправления"},{value:"price",label:"Сначала дешевле"},{value:"days",label:"По длительности"}]}/></div></div>
      {result.items.length ? <div className="cat__grid">{result.items.map((it, i) => <CruiseCard key={it.id} item={it} photo={it.ship ? photoOf.get(it.ship.id) : undefined} priority={i < 3} />)}</div> : <div className="panel cat__empty"><h2>Подходящих круизов пока нет</h2><p>Расширьте период отправления или уберите одно из условий под поиском.</p><button className="btn" disabled={!catalog} onClick={() => setFilters({...EMPTY})}>Сбросить фильтры</button></div>}
      {pages > 1 && <nav className="cat__pager" aria-label="Страницы каталога">{filters.page > 1 && <Link rel="prev" className="btn btn-outline" href={pageHref(basePath, filters, preset, filters.page - 1)} onClick={e => changePage(e, filters.page - 1)}>Назад</Link>}<span>{filters.page} из {pages}</span>{filters.page < pages && <Link rel="next" className="btn btn-outline" href={pageHref(basePath, filters, preset, filters.page + 1)} onClick={e => changePage(e, filters.page + 1)}>Дальше</Link>}</nav>}
    </section>
  </div>;
}
