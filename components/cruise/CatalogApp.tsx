"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useState, type MouseEvent } from "react";
import { loadCatalog, type Catalog } from "@/lib/lightspeed/catalogClient";
import { BASE_PATH, withBasePath } from "@/lib/basePath";
import { EMPTY, PAGE_SIZE, SORTS, catalogView, fromParams, toParams, toQuery, withPreset, type CatalogView, type Filters } from "@/lib/cruises/filters";
import { rememberListing, restoreListingScroll, saveListingScroll } from "@/lib/cruises/listingReturn";
import type { ClientDict as Dict } from "@/lib/cruises/server";
import CruiseSearchPanel from "./CruiseSearchPanel";
import type { DayStats } from "./DatePicker";
import CruiseCard, { type CardItem } from "./CruiseCard";
import SelectField from "./SelectField";
import CruiseTable from "./CruiseTable";
import PromotionFilter from "./PromotionFilter";
import CompanyFilter from "./CompanyFilter";

export type Result = { count: number; items: CardItem[]; facets: { city: Record<number, number>; ship: Record<number, number>; river: Record<number, number>; point: Record<number, number>; operator?: Record<number, number> }; price: { min: number; max: number } | null; promotionIds?: number[] };
type Props = { basePath: string; preset: Partial<Filters>; dict: Dict; initial: Result; today: string; promotionGroups: [string, number[]][] };

const views = [
  { value: "grid", label: "Плитки" },
  { value: "list", label: "Список" },
  { value: "table", label: "Таблица" },
] as const;

/* Значки вида (Lucide): плитки, список, таблица. Подписи для скринридера и подсказки в aria-label и title. */
const VIEW_ICONS = {
  grid: <><rect width="7" height="7" x="3" y="3" rx="1" /><rect width="7" height="7" x="14" y="3" rx="1" /><rect width="7" height="7" x="14" y="14" rx="1" /><rect width="7" height="7" x="3" y="14" rx="1" /></>,
  list: <><rect width="18" height="7" x="3" y="3" rx="1" /><rect width="18" height="7" x="3" y="14" rx="1" /></>,
  table: <><path d="M12 3v18" /><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M3 9h18" /><path d="M3 15h18" /></>,
} as const;

/* Номера страниц для пагинации: первая, последняя и соседи текущей; 0 — многоточие. «1 2 3 … 148», «1 … 9 10 11 … 148». */
function pageList(current: number, total: number): number[] {
  const want = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((n) => want.add(n));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => want.add(n));
  const list = [...want].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: number[] = [];
  list.forEach((n, i) => { if (i && n - list[i - 1] > 1) out.push(0); out.push(n); });
  return out;
}

function pageHref(base: string, f: Filters, preset: Partial<Filters>, page: number, view: CatalogView) {
  const qs = toParams(f, preset);
  if (page > 1) qs.set("page", String(page));
  if (view !== "grid") qs.set("view", view);
  return qs.size ? `${base}?${qs}` : base;
}
export default function CatalogApp({ basePath, preset, dict, initial, today, promotionGroups }: Props) {
  const params = useSearchParams();
  const filters = useMemo(() => fromParams(params), [params]);
  const view = catalogView(params.get("view"));
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true; setStatus("loading");
    loadCatalog().then(c => { if (live) { setCatalog(c); setStatus(c ? "ready" : "error"); } }).catch(() => { if (live) setStatus("error"); });
    return () => { live = false; };
  }, [attempt]);
  const currentHref = pageHref(basePath, filters, preset, filters.page, view);
  useEffect(() => rememberListing(currentHref), [currentHref]);
  // При возврате первая серверная выдача может занимать меньше места, чем отфильтрованный список.
  useLayoutEffect(() => {
    if (status !== "loading") restoreListingScroll(currentHref);
  }, [currentHref, status]);

  const rememberCruiseOrigin = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>(BASE_PATH ? `a[href^="${BASE_PATH}/kruiz/"]` : 'a[href^="/kruiz/"]');
    if (link && !link.target) saveListingScroll(currentHref);
  };

  const updateListing = (next: Filters, nextView = catalogView(new URLSearchParams(window.location.search).get("view"))) => {
    const href = withBasePath(pageHref(basePath, next, preset, next.page, nextView));
    // Не передаём history.state: с ним Next пропускает обновление URL в роутере.
    if (href !== window.location.pathname + window.location.search) window.history.replaceState(null, "", href);
  };
  const result = useMemo(() => catalog ? catalog.search({ ...toQuery(withPreset(filters, preset), today), group: true, promotionFacets: true }) as Result : initial, [catalog, filters, preset, today, initial]);
  /* Календарь дат: заезды по дням при остальных выбранных условиях (без самих дат). */
  const dayStats = useMemo(
    () => (catalog ? catalog.days(toQuery(withPreset({ ...filters, from: undefined, to: undefined, page: 1 }, preset), today)) as DayStats : undefined),
    [catalog, filters, preset, today],
  );
  const photoOf = useMemo(() => new Map(dict.ships.map(s => [s.id, s.photo])), [dict]);
  /* Посадочная («По Волге») применяет пресет к выдаче, а строка поиска должна его показывать как выбранные фильтры.
     Если пользователь снимает или меняет фильтр пресета, посадочная больше не применима: переходим в общий каталог
     с теми условиями, что остались. Остальные изменения уточняют выдачу на месте. */
  const router = useRouter();
  const root = preset.sea === null ? basePath : preset.sea ? "/morskie-kruizy" : "/kruizy";
  const shown = useMemo(() => withPreset(filters, preset), [filters, preset]);
  const PRESET_KEYS = ["from", "to", "daysMin", "daysMax", "priceMax", "city", "river", "ship", "point", "operator"] as const;
  const set = (patch: Partial<Filters>) => {
    const leavesPreset = basePath !== root && PRESET_KEYS.some((k) => {
      const base = preset[k];
      if (!(k in patch) || base == null || (Array.isArray(base) && !base.length)) return false;
      return JSON.stringify(patch[k] ?? null) !== JSON.stringify(base);
    });
    if (leavesPreset) {
      const qs = toParams({ ...shown, ...patch, page: 1 }, { sea: preset.sea });
      router.push(qs.size ? `${root}?${qs}` : root);
      return;
    }
    updateListing({ ...fromParams(new URLSearchParams(window.location.search)), ...patch, page: 1 });
  };
  const togglePromotion = (ids: number[], checked: boolean) => {
    const selected = new Set(fromParams(new URLSearchParams(window.location.search)).promotion);
    for (const id of ids) {
      if (checked) selected.add(id);
      else selected.delete(id);
    }
    set({ promotion: [...selected].sort((a, b) => a - b) });
  };
  const pages = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
  const changePage = (e: MouseEvent, page: number) => {
    if (!catalog || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    updateListing({ ...filters, page });
    document.getElementById("catalog-results")?.scrollIntoView({ block: "start" });
  };
  /* Пока каталог грузится (он подгружается после первой отрисовки), фильтры и сортировка показаны скелетоном, а не текстом:
     круизы уже на месте, ждать нечего, просто кнопки оживут через мгновение. Сообщение остаётся только для ошибки. */
  return <div className={`cat cruise-catalog${status === "loading" ? " cat--loading" : ""}`} aria-busy={status === "loading" || undefined}>
    <CruiseSearchPanel value={{ ...shown, sea: preset.sea }} onChange={set} dict={dict} result={result} today={today} disabled={!catalog} dayStats={dayStats} />
    <section className="cat__list" id="catalog-results" aria-label="Найденные круизы" onClickCapture={rememberCruiseOrigin}>
      {status === "error" && <div className="catalog-status" role="status"><p>Фильтры не загрузились. Список круизов сохранён.</p><button type="button" className="btn btn-outline" onClick={() => setAttempt(n => n + 1)}>Повторить загрузку</button></div>}
      <div className="cat__bar">
        <div className="cat__controls">
          <div className="cat__sort"><span id="sort-label">Сортировка:</span><SelectField label="Сортировка" disabled={!catalog} value={filters.sort} onChange={value=>set({sort:value as Filters["sort"]})} options={[...SORTS]}/></div>
          <PromotionFilter groups={promotionGroups} availableIds={result.promotionIds} selectedIds={filters.promotion}
            disabled={!catalog} onToggle={togglePromotion} onClear={() => set({ promotion: [] })} />
          <CompanyFilter operators={dict.operators ?? []} counts={result.facets.operator ?? {}} selectedIds={filters.operator}
            disabled={!catalog} onChange={(ids) => set({ operator: ids })} />
        </div>
        <div className="cat__views" role="group" aria-label="Вид карточек">
          {views.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={view === value} aria-label={label} title={label} onClick={() => updateListing(filters, value)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{VIEW_ICONS[value]}</svg>
            </button>
          ))}
        </div>
      </div>
      {view === "table" ? <CruiseTable items={result.items} filters={shown} onChange={set} disabled={!catalog} /> : result.items.length ? <div className="cat__grid" data-view={view}>{result.items.map((it, i) => <CruiseCard key={it.id} item={it} photo={it.ship ? photoOf.get(it.ship.id) : undefined} priority={i < 3} view={view} />)}</div> : <div className="panel cat__empty"><h2>Подходящих круизов пока нет</h2><p>Расширьте период отправления или уберите одно из условий под поиском.</p><button className="btn" disabled={!catalog} onClick={() => updateListing(EMPTY)}>Сбросить фильтры</button></div>}
      {pages > 1 && <nav className="cat__pager" aria-label="Страницы каталога">
        {filters.page > 1 ? <Link rel="prev" className="cat__page cat__page--arrow" aria-label="Предыдущая страница" href={pageHref(basePath, filters, preset, filters.page - 1, view)} onClick={e => changePage(e, filters.page - 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10H4.5M9.5 4.8 4.3 10l5.2 5.2" /></svg></Link> : <span className="cat__page cat__page--arrow" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M16 10H4.5M9.5 4.8 4.3 10l5.2 5.2" /></svg></span>}
        {pageList(filters.page, pages).map((n, i) => n === 0
          ? <span key={`gap${i}`} className="cat__page cat__page--gap" aria-hidden="true">…</span>
          : n === filters.page
            ? <span key={n} className="cat__page is-current" aria-current="page">{n}</span>
            : <Link key={n} className="cat__page" href={pageHref(basePath, filters, preset, n, view)} onClick={e => changePage(e, n)} aria-label={`Страница ${n}`}>{n}</Link>)}
        {filters.page < pages ? <Link rel="next" className="cat__page cat__page--arrow" aria-label="Следующая страница" href={pageHref(basePath, filters, preset, filters.page + 1, view)} onClick={e => changePage(e, filters.page + 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11.5M10.5 4.8 15.7 10l-5.2 5.2" /></svg></Link> : <span className="cat__page cat__page--arrow" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4 10h11.5M10.5 4.8 15.7 10l-5.2 5.2" /></svg></span>}
      </nav>}
    </section>
  </div>;
}
