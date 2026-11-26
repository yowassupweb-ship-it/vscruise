"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EMPTY, filterError, toParams, toQuery, type Filters } from "@/lib/cruises/filters";
import { loadCatalog, type Catalog } from "@/lib/lightspeed/catalogClient";
import type { ClientDict as Dict } from "@/lib/cruises/server";
import type { Result } from "./CatalogApp";
import CruiseSearchPanel from "./CruiseSearchPanel";
import type { DayStats } from "./DatePicker";
import CruiseCard from "./CruiseCard";

export default function QuickSearch({ today, dict, initial, children }: { today:string; dict:Dict; initial:Result; children?:ReactNode }) {
  const router = useRouter();
  const [filters,setFilters] = useState<Filters>({...EMPTY});
  const [catalog,setCatalog] = useState<Catalog|null>(null);
  const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(() => { let live=true;setFailed(false); loadCatalog().then(c => {if(live){setCatalog(c);setFailed(!c);}}).catch(() => {if(live)setFailed(true)}); return () => {live=false;}; },[attempt]);
  const result=useMemo(() => catalog ? catalog.search({...toQuery(filters,today),limit:6,group:true}) as Result : initial,[catalog,filters,today,initial]);
  const dayStats=useMemo(()=>catalog?catalog.days(toQuery({...filters,from:undefined,to:undefined},today)) as DayStats:undefined,[catalog,filters,today]);
  const photos=useMemo(()=>new Map(dict.ships.map(s=>[s.id,s.photo])),[dict]);
  const params=toParams(filters),filtered=params.size>0,href=params.size?`/kruizy?${params}`:"/kruizy";
  /* Выбран хоть один параметр — сразу в выдачу, без кнопки «Найти». Пауза — чтобы успели допечатать бюджет.
     Диапазон дат выбирается в два клика: после первого (только «с») ждём второй или закрытия календаря. */
  const halfDates=!!filters.from&&!filters.to&&!filterError(filters);
  useEffect(()=>{
    if(!filtered||halfDates||filterError(filters))return;
    const t=setTimeout(()=>router.push(href),400);
    return()=>clearTimeout(t);
  },[href,halfDates]);
  /* toggle у <details> не всплывает — ловим на фазе перехвата. */
  const wrap=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=wrap.current;if(!el)return;
    const onToggle=(e:Event)=>{const d=e.target as HTMLDetailsElement;if(d.tagName==="DETAILS"&&!d.open&&halfDates)router.push(href);};
    el.addEventListener("toggle",onToggle,true);
    return()=>el.removeEventListener("toggle",onToggle,true);
  },[halfDates,href,router]);
  return <>
    <div ref={wrap} style={{display:"contents"}}>
    <CruiseSearchPanel value={filters} onChange={patch=>setFilters(f=>({...f,...patch,page:1}))} dict={dict} result={result} today={today} disabled={!catalog} onSearch={() => router.push(href)} dayStats={dayStats} />
    </div>
    {failed&&<div className="catalog-status" role="status"><p>Фильтры не загрузились. Круизы можно посмотреть ниже.</p><button className="btn btn-outline" type="button" onClick={()=>setAttempt(n=>n+1)}>Повторить загрузку</button></div>}
    {children}
    <section className="sec home-departures" aria-label="Круизы по выбранным условиям">
      <h2>{filtered?"Подходящие круизы":"Круизы на ближайшие даты"}</h2>
      {result.items.length?<div className="cat__grid">{result.items.map((it,i)=><CruiseCard key={it.id} item={it} photo={it.ship?photos.get(it.ship.id):undefined} priority={i<3}/>)}</div>:<div className="panel cat__empty"><p>Подходящих круизов пока нет. Измените даты или уберите одно из условий.</p><button className="btn btn-outline" type="button" onClick={()=>setFilters({...EMPTY})}>Сбросить фильтры</button></div>}
      {result.items.length>0&&<p className="home-departures__all"><Link className="btn btn-outline" href={href}>{filtered?"Все подходящие круизы":"Все круизы"}</Link></p>}
    </section>
  </>;
}
