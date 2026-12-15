import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd, breadcrumbs, itemListNode, webPageNode } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { allLandings, cruisePath, type Landing } from "@/lib/cruises/landings";
import { fromParams, PAGE_SIZE, toParams, toQuery, withPreset, type Params } from "@/lib/cruises/filters";
import { dateRu, plural, rubPerPerson } from "@/lib/cruises/format";
import { dictFor, getCatalog, getDict, todayIso } from "@/lib/cruises/server";
import { landingBase, landingEditorial, landingEntry, landingIndexable, pageMetadata } from "@/lib/cruises/seo";
import CatalogApp, { type Result } from "./CatalogApp";
import InquiryIllustration from "./InquiryIllustration";
import LeadForm from "./LeadForm";
import { groupPromotions } from "@/lib/cruises/promotions";

/* Страница выдачи и посадочные. Стратегия корпсайта: адрес посадочной чистый, пресет фильтров
   внутри неё, query — только уточнения (canonical всё равно чистый), а посадочная без
   MIN_INDEXABLE заездов закрыта от индексации и не попадает в sitemap. */

export async function catalogMetadata(landing: Landing, searchParams: Promise<Params>): Promise<Metadata> {
  const [params, base, editorial] = await Promise.all([searchParams, landingBase(landing), landingEditorial()]);
  const filters = fromParams(params);
  const filtered = toParams(filters, landing.preset).size > 0;
  const page = filtered ? 1 : filters.page;
  if (page > 1) {
    const catalog = await getCatalog();
    const paged = catalog.search({ ...toQuery(withPreset(filters, landing.preset), todayIso()), group: true, limit: 1 });
    if (!paged.items.length) notFound();
  }
  const description = landingEntry(editorial, landing.path).meta || landing.description;
  return pageMetadata({
    path: page > 1 ? `${landing.path}?page=${page}` : landing.path,
    title: page > 1 ? `${landing.title} — страница ${page}` : landing.title,
    description: page > 1 ? `${description} Страница ${page}.` : description,
    indexable: !filtered && landingIndexable(landing, base.count, editorial),
  });
}

export default async function CatalogPage({ landing, searchParams }: { landing: Landing; searchParams: Promise<Params> }) {
  const [catalog, dict, sp, base, editorial] = await Promise.all([getCatalog(), getDict(), searchParams, landingBase(landing), landingEditorial()]);
  const today = todayIso();
  const userFilters = fromParams(sp);
  const filtered = toParams(userFilters, landing.preset).size > 0;
  const page = filtered ? 1 : userFilters.page;
  const path = page > 1 ? `${landing.path}?page=${page}` : landing.path;
  const entry = landingEntry(editorial, landing.path);
  const promotionGroups = [...groupPromotions(catalog.dict.promotions ?? [])]
    .sort(([a], [b]) => a.localeCompare(b, "ru"))
    .map(([name, variants]): [string, number[]] => [name, variants.map(({ id }) => id)]);
  /* Карточки склеены по судну, маршруту и длительности (group); base ниже считает заезды: на нём пороги индексации и текст «N заездов». */
  const initial = catalog.search({ ...toQuery(withPreset(userFilters, landing.preset), today), group: true, promotionFacets: true }) as Result;
  if (page > 1 && !initial.items.length) notFound();
  const nearest = base.items[0];
  const sea = landing.preset.sea === true;
  const mixed = landing.preset.sea === null;

  /* Перелинковка: реки и города, представленные в этой посадочной (по фасетам пресета). */
  const landings = allLandings(dict);
  const links = (kind: "river" | "city", facet: Record<number, number>, key: "river" | "city") =>
    landings
      .filter((l) => l.kind === kind && (l.preset.sea === true) === sea &&
        l.path !== landing.path && landingIndexable(l, facet[l.preset[key]?.[0] ?? -1] ?? 0, editorial))
      .sort((a, b) => (facet[b.preset[key]![0]] ?? 0) - (facet[a.preset[key]![0]] ?? 0))
      .slice(0, 12);
  const riverLinks = links("river", base.facets.river, "river");
  const cityLinks = links("city", base.facets.city, "city");

  const rootPath = sea ? "/morskie-kruizy" : "/kruizy";
  const crumbs = [
    { name: "Главная", url: `${SITE_URL}/` },
    { name: sea ? "Морские круизы" : "Круизы", url: `${SITE_URL}${rootPath}` },
    ...(landing.path !== rootPath ? [{ name: landing.h1, url: `${SITE_URL}${landing.path}` }] : []),
  ];
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path, name: page > 1 ? `${landing.title} — страница ${page}` : landing.title, description: entry.meta || landing.description, type: "CollectionPage" }),
      breadcrumbs(crumbs),
      itemListNode(initial.items.map((i) => ({ url: `${SITE_URL}${cruisePath(i.id)}`, name: i.route || (sea ? "Морской круиз" : "Речной круиз") })), (userFilters.page - 1) * PAGE_SIZE),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <div className="container cat-head">
        <PageBack/>
        <h1 className="cat-head__title">{landing.h1}</h1>
        <p className="cat-head__lead">{entry.lead || `Выберите направление, даты и ${mixed ? "судно" : sea ? "лайнер" : "теплоход"}`}</p>
      </div>

      <div className="container container--wide">
        <CatalogApp
          key={landing.path}
          basePath={landing.path}
          preset={landing.preset}
          dict={dictFor(catalog, mixed ? null : sea)}
          initial={initial}
          promotionGroups={promotionGroups}
          today={today}
        />
      </div>

      {/* Как на корпсайте и странице круиза: заявка на подбор под выдачей. */}
      <div className="container">
        <section className="cp-booking cat-booking" id="cat-booking" aria-labelledby="cat-booking-title">
          <div className="cp-booking__intro">
            <h2 id="cat-booking-title" className="cat-booking__title">Не нашли подходящий круиз?</h2>
            <p>Напишите нам, и мы поможем подобрать маршрут.</p>
            <InquiryIllustration />
          </div>
          <div className="cp-booking__form">
            <LeadForm source="catalog" cruise={landing.h1} doneText="Заявка сохранена. Менеджер перезвонит и предложит подходящие круизы." />
          </div>
        </section>
      </div>

      <section className="container catalog-about" aria-label="О направлении">
        {entry.intro && <h2>{entry.heading || landing.h1}</h2>}
        <p>{base.count > 0
          ? `${base.count.toLocaleString("ru-RU")} ${plural(base.count, "заезд", "заезда", "заездов")} в продаже${nearest ? `: ближайший отправляется ${dateRu(nearest.start)}` : ""}${base.price ? `, цены от ${rubPerPerson(base.price.min)}` : ""}. ${landing.description}`.replace(/\.\.\s/g, ". ")
          : `${landing.description} Сейчас в продаже заездов нет — позвоните, подберём похожий маршрут.`}</p>
        {entry.intro?.trim().split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </section>
      {(riverLinks.length > 0 || cityLinks.length > 0) && (
        <section className="container cat-links" aria-label="Другие направления">
          {riverLinks.length > 0 && (
            <div>
              <h2>{sea ? "Морские направления" : "Круизы по рекам и озёрам"}</h2>
              <ul>
                {riverLinks.map((l) => (
                  <li key={l.path}>
                    <Link href={l.path}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {cityLinks.length > 0 && (
            <div>
              <h2>{sea ? "Порты отправления" : "Города отправления"}</h2>
              <ul>
                {cityLinks.map((l) => (
                  <li key={l.path}>
                    <Link href={l.path}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      <PageTrail items={crumbs.map(c=>({label:c.name,href:new URL(c.url).pathname}))}/>
    </>
  );
}
