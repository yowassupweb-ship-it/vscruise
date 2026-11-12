"use client";

import Link from "next/link";

import { NAV } from "@/lib/site";
import { useActiveNav } from "@/lib/useActiveNav";

/* Ссылки хедера и подсветка активной вкладки.

   href — чистый адрес раздела (посадочная, lib/landings.ts), без
   текущих query выдачи: переход по хедеру — это переход в ДРУГОЙ
   раздел, а не уточнение текущего, поэтому старые фильтры (тип, длительность,
   коллекции, текст поиска) должны сбрасываться, а не тянуться следом. */

export default function NavTabs() {
  const active = useActiveNav();

  return (
    <>
      {NAV.map((item, i) => (
        <Link key={item.label} className={`tab${i === active ? " active" : ""}`} href={item.href} aria-current={i===active?"page":undefined}>
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function NavTabsFallback() {
  return (
    <>
      {NAV.map((item) => (
        <Link key={item.label} className="tab" href={item.href}>
          {item.label}
        </Link>
      ))}
    </>
  );
}
