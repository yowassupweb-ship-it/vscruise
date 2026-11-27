import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd, breadcrumbs, itemListNode, webPageNode } from "@/lib/schema";
import { OG_COMMON, SITE_URL, DEFAULT_OG_IMAGES, IS_PROD_DEPLOYMENT } from "@/lib/site";
import { MIN_INDEXABLE, allLandings, cruisePath, type Landing } from "@/lib/cruises/landings";
import { catalogView, fromParams, toQuery, withPreset, type Params } from "@/lib/cruises/filters";
import { dateRu, plural, rubPerPerson } from "@/lib/cruises/format";
import { dictFor, getCatalog, getDict, todayIso, type Dict } from "@/lib/cruises/server";
import { shipCover } from "@/lib/cruises/ship-covers";
import CatalogApp, { type Result } from "./CatalogApp";
import CruisePhoto from "./CruisePhoto";
import LeadForm from "./LeadForm";

/* Страница выдачи и посадочные. Стратегия корпсайта: адрес посадочной чистый, пресет фильтров
   внутри неё, query — только уточнения (canonical всё равно чистый), а посадочная без
   MIN_INDEXABLE заездов закрыта от индексации и не попадает в sitemap. */

async function baseResult(landing: Landing) {
  const catalog = await getCatalog();
  const f = withPreset({ ...fromParams({}) }, landing.preset);
  return catalog.search({ ...toQuery(f, todayIso()), limit: 1 }) as Result;
}

export async function landingCount(landing: Landing): Promise<number> {
  return (await baseResult(landing)).count;
}

export async function catalogMetadata(landing: Landing, searchParams: Promise<Params>): Promise<Metadata> {
  const sp = await searchParams;
  const page = fromParams(sp).page;
  const count = await landingCount(landing);
  const title = page > 1 ? `${landing.title} — страница ${page}` : landing.title;
  const canonical = page > 1 ? `${landing.path}?page=${page}` : landing.path;
  const indexable = IS_PROD_DEPLOYMENT && count >= MIN_INDEXABLE;
  return {
    title,
    description: landing.description,
    alternates: { canonical },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: { ...OG_COMMON, title, description: landing.description, url: `${SITE_URL}${canonical}`, images: DEFAULT_OG_IMAGES },
  };
}

export default async function CatalogPage({ landing, searchParams }: { landing: Landing; searchParams: Promise<Params> }) {
  const [catalog, dict, sp] = await Promise.all([getCatalog(), getDict(), searchParams]);
  const today = todayIso();
  const userFilters = fromParams(sp);
  /* Карточки склеены по судну, маршруту и длительности (group); base ниже считает заезды: на нём пороги индексации и текст «N заездов». */
  const initial = catalog.search({ ...toQuery(withPreset(userFilters, landing.preset), today), group: true }) as Result;
  const base = await baseResult(landing);
  const nearest = (catalog.search({ ...toQuery(withPreset({ ...fromParams({}) }, landing.preset), today), limit: 1 }) as Result).items[0];

  /* Перелинковка: реки и города, представленные в этой посадочной (по фасетам пресета). */
  const landings = allLandings(dict);
  const links = (kind: "river" | "city", facet: Record<number, number>, key: "river" | "city") =>
    landings
      .filter((l) => l.kind === kind && l.path !== landing.path && (facet[l.preset[key]?.[0] ?? -1] ?? 0) >= MIN_INDEXABLE)
      .sort((a, b) => (facet[b.preset[key]![0]] ?? 0) - (facet[a.preset[key]![0]] ?? 0))
      .slice(0, 12);
  const riverLinks = links("river", base.facets.river, "river");
  const cityLinks = links("city", base.facets.city, "city");

  const sea = landing.preset.sea === true;

  /* Фото в заявке под выдачей: случайная обложка судна (как в баннере главной, ship-covers.json),
     сначала из судов этой посадочной, если у них нет обложек — из всего флота. */
  const covers = (catalog.dict as Dict).ships
    .map((s) => ({ ship: s, photo: shipCover(s.id).photo }))
    .filter((x): x is { ship: typeof x.ship; photo: string } => !!x.photo);
  const shipFacet = base.facets.ship as Record<number, number>;
  const inLanding = covers.filter((x) => (shipFacet[x.ship.id] ?? 0) > 0);
  const pool = inLanding.length > 0 ? inLanding : covers;
  const bookingShip = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : undefined;
  const rootPath = sea ? "/morskie-kruizy" : "/kruizy";
  const crumbs = [
    { name: "Главная", url: `${SITE_URL}/` },
    { name: sea ? "Морские круизы" : "Круизы", url: `${SITE_URL}${rootPath}` },
    ...(landing.path !== rootPath ? [{ name: landing.h1, url: `${SITE_URL}${landing.path}` }] : []),
  ];
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { ...webPageNode({ path: landing.path, name: landing.title, description: landing.description, type: "CollectionPage" }) },
      breadcrumbs(crumbs),
      itemListNode(initial.items.map((i) => ({ url: `${SITE_URL}${cruisePath(i.id)}`, name: i.route || (sea ? "Морской круиз" : "Речной круиз") }))),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <div className="container cat-head">
        <PageBack/>
        <h1 className="cat-head__title">{landing.h1}</h1>
        <p className="cat-head__lead">Выберите направление, даты и {sea ? "лайнер" : "теплоход"}</p>
      </div>

      <div className="container container--wide">
        <CatalogApp
          key={landing.path}
          basePath={landing.path}
          preset={landing.preset}
          dict={dictFor(catalog, sea)}
          initial={initial}
          initialFilters={userFilters}
          initialView={catalogView(sp.view)}
          today={today}
        />
      </div>

      {/* Как на корпсайте и странице круиза: заявка на подбор под выдачей. */}
      <div className="container">
        <section className="cp-booking cat-booking" id="cat-booking" aria-labelledby="cat-booking-title">
          <div className="cp-booking__intro">
            <h2 id="cat-booking-title" className="cat-booking__title">Заявка на круиз</h2>
            <p className="cp-booking__route">Подберём {sea ? "морской круиз" : "круиз"} под ваши даты и бюджет</p>
            <p className="cp-booking__note">Оставьте контакты и пожелания: менеджер перезвонит, предложит подходящие заезды и проверит наличие кают.</p>
            {bookingShip && (
              <div className="cp-booking__photo">
                <CruisePhoto src={bookingShip.photo} alt={`${sea ? "Лайнер" : "Теплоход"} «${bookingShip.ship.name}»`} sizes="(max-width: 1200px) 38vw, 420px" />
              </div>
            )}
          </div>
          <div className="cp-booking__form">
            <LeadForm source="catalog" cruise={landing.h1} doneText="Заявка сохранена. Менеджер перезвонит и предложит подходящие круизы." />
          </div>
        </section>
      </div>

      <section className="container catalog-about" aria-label="О направлении">
        <p>{base.count > 0
          ? `${base.count.toLocaleString("ru-RU")} ${plural(base.count, "заезд", "заезда", "заездов")} в продаже${nearest ? `: ближайший отправляется ${dateRu(nearest.start)}` : ""}${base.price ? `, цены от ${rubPerPerson(base.price.min)}` : ""}. ${landing.description}`.replace(/\.\.\s/g, ". ")
          : `${landing.description} Сейчас в продаже заездов нет — позвоните, подберём похожий маршрут.`}</p>
      </section>
      {!sea && (riverLinks.length > 0 || cityLinks.length > 0) && (
        <section className="container cat-links" aria-label="Другие направления">
          {riverLinks.length > 0 && (
            <div>
              <h2>Круизы по рекам</h2>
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
              <h2>Города отправления</h2>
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
