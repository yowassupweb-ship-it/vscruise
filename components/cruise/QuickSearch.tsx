"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { EMPTY, toParams, toQuery, type Filters } from "@/lib/cruises/filters";
import { loadCatalog, type Catalog } from "@/lib/lightspeed/catalogClient";
import type { Dict } from "@/lib/cruises/server";
import type { Result } from "./CatalogApp";
import CruiseSearchPanel from "./CruiseSearchPanel";
import CruiseCard from "./CruiseCard";

export default function QuickSearch({ today, dict, initial, children }: { today:string; dict:Dict; initial:Result; children?:ReactNode }) {
  const [filters,setFilters] = useState<Filters>({...EMPTY});
  const [catalog,setCatalog] = useState<Catalog|null>(null);
  const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(() => { let live=true;setFailed(false); loadCatalog().then(c => {if(live){setCatalog(c);setFailed(!c);}}).catch(() => {if(live)setFailed(true)}); return () => {live=false;}; },[attempt]);
  const result=useMemo(() => catalog ? catalog.search({...toQuery(filters,today),limit:6}) as Result : initial,[catalog,filters,today,initial]);
  const photos=useMemo(()=>new Map(dict.ships.map(s=>[s.id,s.photo])),[dict]);
  const params=toParams(filters),filtered=params.size>0,href=params.size?`/kruizy?${params}`:"/kruizy";
  return <>
    <CruiseSearchPanel value={filters} onChange={patch=>setFilters(f=>({...f,...patch,page:1}))} dict={dict} result={result} today={today} disabled={!catalog}/>
    {failed&&<div className="catalog-status" role="status"><p>Фильтры не загрузились. Круизы можно посмотреть ниже.</p><button className="btn btn-outline" type="button" onClick={()=>setAttempt(n=>n+1)}>Повторить загрузку</button></div>}
    {children}
    <section className="sec home-departures" aria-label="Круизы по выбранным условиям">
      <h2>{filtered?"Подходящие круизы":"Ближайшие отправления"}</h2>
      {result.items.length?<div className="cat__grid">{result.items.map((it,i)=><CruiseCard key={it.id} item={it} photo={it.ship?photos.get(it.ship.id):undefined} priority={i<3}/>)}</div>:<div className="panel cat__empty"><p>Подходящих круизов пока нет. Измените даты или уберите одно из условий.</p><button className="btn btn-outline" type="button" onClick={()=>setFilters({...EMPTY})}>Сбросить фильтры</button></div>}
      {result.items.length>0&&<p className="home-departures__all"><Link className="btn btn-outline" href={href}>{filtered?"Все подходящие круизы":"Все круизы"}</Link></p>}
    </section>
  </>;
}
