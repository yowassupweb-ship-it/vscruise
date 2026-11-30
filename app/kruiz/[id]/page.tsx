import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import CruiseSimilar, { similarCruises } from "@/components/cruise/CruiseSimilar";
import Price from "@/components/cruise/Price";
import type { Metadata } from "next";
import CruiseMobileAction from "@/components/cruise/CruiseMobileAction";
import CruiseGallery, { type GalleryImage } from "@/components/cruise/CruiseGallery";
import CruisePhoto from "@/components/cruise/CruisePhoto";
import CruiseProgram from "@/components/cruise/CruiseProgram";
import { CruiseInclusions, CruiseOffers } from "@/components/cruise/CruiseTerms";
import CruiseTabs from "@/components/cruise/CruiseTabs";
import Disclosure from "@/components/cruise/Disclosure";
import PhotoSet from "@/components/cruise/PhotoSet";
import CruiseShare from "@/components/cruise/CruiseShare";
import FitSide from "@/components/cruise/FitSide";
import CruiseCabins from "@/components/cruise/CruiseCabins";
import RouteOverview from "@/components/cruise/RouteOverview";
import Link from "next/link";
import { notFound } from "next/navigation";

import LeadForm from "@/components/cruise/LeadForm";
import CruiseLeadButton from "@/components/cruise/CruiseLeadButton";
import type { CruiseLeadContext } from "@/lib/cruiseLead";
import { fetchCruiseDetails } from "@/lib/cruises/api";
import Stars from "@/components/cruise/Stars";
import { cabinsText, daysText, dateRu, plural, dateRange, endDate, rub, rubPerPerson } from "@/lib/cruises/format";
import { shipPath, cruisePath, dataLandings } from "@/lib/cruises/landings";
import { getCatalog, todayIso, type Dict } from "@/lib/cruises/server";
import { photoDedupe } from "@/lib/cruises/photo-key";
import { shipCover } from "@/lib/cruises/ship-covers";
import { slugify } from "@/lib/cruises/slug";
import { JsonLd, breadcrumbs, cruiseNode, webPageNode } from "@/lib/schema";
import { IS_PROD_DEPLOYMENT, OG_COMMON, SITE_URL, CONTACTS } from "@/lib/site";

/* Страница заезда. Основа — каталог (id, даты, цена, каюты: он же питает выдачу), живые детали из Infoflot API
   (lib/cruises/api.ts): программа по портам с фото городов и экскурсиями, каюты с описаниями и фото, теплоход,
   что включено, скидки, документы. Кэш 10 минут (теплоход — час). Нет данных API — страница остаётся на каталоге.
   Нет заезда в каталоге (уже ушёл или распродан) — 404: страница без данных хуже честного 404. */

type Props = { params: Promise<{ id: string }> };

async function load(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  const item = (await getCatalog()).get(id);
  return item ? { id, item } : null;
}

const title = (c: { route: string; start: string; days: number }) =>
  `Круиз ${c.route}, ${dateRu(c.start)}, ${daysText(c.days)}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).id);
  if (!found) return {};
  const { item: c } = found;
  const t = title(c);
  const d = `${c.sea ? "Морской круиз" : "Речной круиз"} ${c.route} на ${c.sea ? "лайнере" : "теплоходе"} «${c.ship?.name ?? ""}»: отправление ${dateRu(c.start)}, ${daysText(c.days)}, цена от ${rubPerPerson(c.price)}.${c.sea ? "" : ` ${cabinsText(c.free)}.`}`;
  return {
    title: t,
    description: d,
    alternates: { canonical: `/kruiz/${found.id}` },
    robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { ...OG_COMMON, type: "website", title: t, description: d, url: `${SITE_URL}/kruiz/${found.id}`, ...(c.ship?.photo ? { images: [{ url: c.ship.photo.startsWith("/") ? `${SITE_URL}${c.ship.photo}` : c.ship.photo }] } : {}) },
  };
}

/* Иконки Lucide (линия 2 px, currentColor): файл со стрелкой вниз и карта. */
const DocIcon = ({ kind }: { kind: "file" | "map" }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {kind === "file"
      ? <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M12 12v6" /><path d="m9 15 3 3 3-3" /></>
      : <><path d="M14.1 5.55a2 2 0 0 0 1.8 0l3.66-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.55 2.28a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0l-3.66 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9l4.55-2.28a2 2 0 0 1 1.8 0z" /><path d="M15 5.76v15" /><path d="M9 3.24v15" /></>}
  </svg>
);

const absolute = (u?: string) => (u && u.startsWith("/") ? `${SITE_URL}${u}` : u);

export default async function CruisePage({ params }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  const { id, item: c } = found;
  const details = await fetchCruiseDetails(id, c.ship?.id);
  const end = endDate(c.start, c.days);
  const name = title(c);
  const vessel = c.sea ? "Лайнер" : "Теплоход";
  const ship = details?.ship ?? null;
  const itinerary = details?.ports.map((s) => s.place).filter(Boolean);
  const stops = itinerary?.length ? itinerary : c.route.split(/\s+[–—-]\s+/).filter(Boolean);
  const catalog = await getCatalog();
  /* Другие даты того же судна и маршрута: всё расписание с сегодняшнего дня, а не только после открытого заезда.
     Раньше брались заезды начиная с этой даты, и список менялся от даты к дате (с последней даты он был пуст). */
  const otherDates = c.ship ? catalog.search({ ship: [c.ship.id], fromDay: todayIso(), minFree: 1, limit: catalog.total }).items
    .filter((it: { id: number; route: string }) => it.id !== id && it.route === c.route).slice(0, 4) : [];

  /* «Рекомендуем»: все карточки выдачи того же вида (речные или морские), склеенные по датам, — подбор в CruiseSimilar. */
  const today = todayIso();
  const pool = catalog.search({ fromDay: today, minFree: 1, sea: !!c.sea, group: true, limit: catalog.total }).items;
  const similar = similarCruises({ ...c, id }, pool);
  const catalogShips = new Map((catalog.dict as { ships: { id: number; photo: string }[] }).ships.map((s) => [s.id, s]));
  /* «Смотрите также»: разделы каталога, к которым относится круиз — реки маршрута, город отправления, судно и весь вид. */
  const landingByLabel = new Map(dataLandings(catalog.dict as Dict).map((l) => [`${l.kind}:${l.kind === "river" ? (l.preset.river ?? [])[0] : (l.preset.city ?? [])[0]}`, l]));
  const dictRivers = (catalog.dict as Dict).rivers;
  const dictCities = (catalog.dict as Dict).cities;
  const related: { name: string; href: string }[] = [];
  const addRelated = (name: string | undefined, href: string | undefined) => {
    if (name && href && !related.some((r) => r.href === href)) related.push({ name, href });
  };
  if (!c.sea) {
    for (const r of c.rivers as string[]) {
      const rid = dictRivers.find((x) => x.name === r)?.id;
      const l = rid != null ? landingByLabel.get(`river:${rid}`) : undefined;
      addRelated(l?.label, l?.path);
    }
    const cid = dictCities.find((x) => x.name === c.city)?.id;
    const lc = cid != null ? landingByLabel.get(`city:${cid}`) : undefined;
    addRelated(lc?.label ? `Круизы ${lc.label.replace(/^Из /u, "из ")}` : undefined, lc?.path);
  }
  if (c.ship) addRelated(`Все круизы на ${c.sea ? "лайнере" : "теплоходе"} «${c.ship.name}»`, shipPath(c.ship));
  addRelated(c.sea ? "Все морские круизы" : "Все речные круизы", c.sea ? "/morskie-kruizy" : "/kruizy");

  const shipName = ship?.name || c.ship?.name;
  /* Первое фото то же, что на карточке выдачи (обложка судна из каталога), а не обложка из API: иначе при переходе картинка меняется. */
  const shipPhoto = c.ship?.photo || details?.shipCover;
  /* Раздел «Теплоход» открывается официальным снимком судна. c.ship.photo в каталоге — фото маршрута (город, музей), его здесь нет. */
  const shipOwnPhoto = (c.ship ? shipCover(c.ship.id).photo : undefined) || details?.shipCover;
  const shipGallery: GalleryImage[] = [];
  const freshShip = photoDedupe();
  if (shipOwnPhoto && freshShip(shipOwnPhoto)) shipGallery.push({ src: shipOwnPhoto, alt: `${vessel} «${shipName}»` });
  for (const { url, caption } of ship?.photos ?? []) {
    if (freshShip(url)) shipGallery.push({ src: url, alt: caption || `${vessel} «${shipName}»` });
  }
  const fresh = photoDedupe();
  const gallery: GalleryImage[] = [];
  const add = (src: string | undefined, alt: string) => { if (src && fresh(src)) gallery.push({ src, alt }); };
  add(shipPhoto, `${vessel} «${shipName ?? ""}»`);
  details?.gallery.forEach((url) => add(url, `Фото маршрута «${c.route}»`));
  ship?.photos.slice(0, 10).forEach((p) => add(p.url, p.caption || `${vessel} ${ship.name}`));

  const hasProgram = !!details?.ports.length;
  const cabins = details?.cabins ?? [];
  const requestCategories = cabins.filter(({ soldOut }) => !soldOut);
  const hasCabins = cabins.length > 0;
  const hotelsOnly = hasCabins && cabins.every(({ hotel }) => hotel);
  const accommodationTitle = hotelsOnly ? "Размещение и цены" : cabins.some(({ hotel }) => hotel) ? "Каюты, размещение и цены" : "Каюты и цены";
  const free = details?.capacity?.free ?? c.free;
  const actionLabel = free > 0 || c.sea ? "Оставить заявку" : "Уточнить наличие";
  const hasIncluded = !!(details?.include.length || details?.additional.length);
  const hasOffers = !!(details?.discounts.length || details?.offers.length);
  const hasDocs = !!(details?.docs.pdf || details?.docs.doc || details?.docs.map);
  const shipText = ship?.text ?? [];
  /* Заявка из модалки (lib/cruiseLead.ts): круиз целиком; категория и каюта добавляются в CruiseCabins. */
  const lead: Omit<CruiseLeadContext, "level"> = {
    cruiseId: id,
    title: details?.title || c.route,
    route: c.route,
    start: c.start,
    days: c.days,
    ship: c.ship ? { name: c.ship.name, stars: c.ship.stars } : undefined,
    sea: !!c.sea,
    price: c.price,
    photo: shipPhoto,
    categories: requestCategories.map(({ name, price, hotel }) => ({ name, price, hotel })),
  };
  const shipSections = ship?.sections ?? [];

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path: `/kruiz/${id}`, name, type: "ItemPage" }),
      breadcrumbs([
        { name: "Главная", url: `${SITE_URL}/` },
        { name: c.sea ? "Морские круизы" : "Круизы", url: `${SITE_URL}${c.sea ? "/morskie-kruizy" : "/kruizy"}` },
        { name, url: `${SITE_URL}/kruiz/${id}` },
      ]),
      cruiseNode({
        id,
        name,
        description: `${c.sea ? "Морской круиз" : "Речной круиз"} ${c.route} на ${c.sea ? "лайнере" : "теплоходе"} «${c.ship?.name ?? ""}».`,
        start: c.start,
        end,
        price: c.price,
        free: c.free,
        image: absolute(c.ship?.photo),
        ship: c.ship?.name,
        stops,
      }),
    ],
  };

  return (
    <div className="cp-page">
      <JsonLd data={graph} />
      <div className="container cp-back">
        <PageBack listing />
      </div>

      <div className="container cp-top">
        <div className="cp-top__side"><FitSide>
        <div className="cp-intro">
          <p className="cp-intro__meta">
            <span>{c.sea ? "Морской круиз" : "Речной круиз"}</span>
            <span>{daysText(c.days)}{details?.nights ? ` / ${details.nights} ${plural(details.nights, "ночь", "ночи", "ночей")}` : ""}</span>
          </p>
          {/* Есть название программы — оно заголовок, маршрут строкой ниже; нет — заголовок сам маршрут. */}
          {details?.title ? (
            <>
              <h1 className="cp-intro__title">{details.title}</h1>
              <p className="cp-intro__route">{c.route.replace(/ ([–—]) /g, "\u00a0$1 ")}</p>
            </>
          ) : (
            <h1 className="cp-intro__title" data-length={c.route.length > 80 ? "long" : undefined}>{c.route.replace(/ ([–—]) /g, "\u00a0$1 ")}</h1>
          )}
          {c.ship && (
            <p className="cp-intro__vessel">
              {vessel} <Link href={shipPath(c.ship)}>«{c.ship.name}»</Link>{c.ship.stars ? <Stars n={c.ship.stars} /> : null}
            </p>
          )}
          {c.rivers.length > 0 && (
            <ul className="cp-intro__waters" aria-label={c.sea ? "Моря" : "Реки"}>
              {c.rivers.map((r: string) => (
                <li key={r}>{c.sea ? <span>{r}</span> : <Link href={`/kruizy/${slugify(r)}`}>{r}</Link>}</li>
              ))}
            </ul>
          )}
          <dl className="cp-intro__facts">
            <div>
              <dt>Отправление</dt>
              <dd>
                <time dateTime={c.start}>{dateRu(c.start)}</time>
                {(c.city || c.time) && <span>{[c.city, c.time].filter(Boolean).join(" · ")}</span>}
              </dd>
            </div>
            <div>
              <dt>Возвращение</dt>
              <dd><time dateTime={end}>{dateRu(end)}</time></dd>
            </div>
          </dl>
        </div>
        <aside className="cp-summary" aria-label="Стоимость и заявка">
          <div className="cp-summary__price">
            <b><span className="cp-summary__from">от</span> <Price value={c.price} /></b>
            {!c.sea && (free > 0 ? !hotelsOnly && <small>{cabinsText(free)}</small> : <small>Свободных мест нет</small>)}
          </div>
          <CruiseShare title={name} />
          <CruiseLeadButton id="cr-booking-action" className="btn" href="#cr-booking" context={{ ...lead, level: "cruise" }}>{actionLabel}</CruiseLeadButton>
        </aside>
        </FitSide></div>
        <div className="cp-top__gallery">
          <CruiseGallery images={gallery} priority label="Фотографии круиза" />
        </div>
      </div>

      <div className="container cp">
        {/* «Важно» из Infoflot (визы, документы, особые условия): над вкладками, чтобы не потерялось внутри одной из них. */}
        {details?.important.length ? (
          <div className="cp-important" role="note">
            {/* Значок «важно»: badge-alert из Lucide (та же библиотека, что у остальных значков сайта), крупно. */}
            <svg className="cp-important__icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
              <line x1="12" x2="12" y1="8" y2="12" />
              <line x1="12" x2="12.01" y1="16" y2="16" />
            </svg>
            <div>
              <b>Важно</b>
              {details.important.map((t, i) => <p key={i}>{t}</p>)}
            </div>
          </div>
        ) : null}
        <CruiseTabs tabs={[
          ...(hasProgram ? [{ id: "cr-program", label: "Программа", content: (
            <section aria-labelledby="cr-program-title">
              <h2 id="cr-program-title">Программа круиза</h2>
              {(details?.routeNote || details?.description.length) ? (
                <div className="cp-program-lead">
                  {details?.routeNote && <p className="cp-program-lead__note">{details.routeNote}</p>}
                  {details?.description.map((t, i) => <p key={i}>{t}</p>)}
                </div>
              ) : null}
              <CruiseProgram ports={details!.ports} startDay={c.start} />
            </section>
          ) }] : []),
          { id: "cr-route", label: "Маршрут", content: <RouteOverview stops={stops} ports={details?.ports} /> },

          ...(hasCabins ? [{ id: "cr-cabins", label: accommodationTitle, content: (
            <section aria-labelledby="cr-cabins-title">
              <h2 id="cr-cabins-title">{accommodationTitle}</h2>
              <CruiseCabins cabins={cabins} lead={lead} />
              {details?.dues && (details.dues.port || details.dues.service || details.dues.fuel) ? (
                <p className="cp-dues">
                  Сборы: {[details.dues.port && `портовый ${rub(details.dues.port)}`, details.dues.service && `сервисный ${rub(details.dues.service)}`, details.dues.fuel && `топливный ${rub(details.dues.fuel)}`].filter(Boolean).join(", ")}.
                </p>
              ) : null}
            </section>
          ) }] : []),

          ...(shipName ? [{ id: "cr-ship", label: vessel, content: (
            <section aria-labelledby="cr-ship-title">
              <h2 id="cr-ship-title">{vessel} «{shipName}»</h2>
              <div className="cp-ship">
                <div className="cp-ship__cover">
                  <PhotoSet variant="mosaic" photos={shipGallery.map((g) => g.src)} label={`${vessel} «${shipName}»`} />
                </div>
                <div className="cp-ship__details">
                  {/* Описание по разделам Infoflot: вступление на виду, разделы с заголовками («Размещение», «Питание»…)
                      под одной ссылкой. Раньше текст шёл сплошняком и «Читать полностью» разрывал раздел посередине. */}
                  {shipSections.length > 0 ? (
                    <div className="cp-card">
                      {shipSections.slice(0, 1).map((sec, i) => (
                        <div className="cp-ship-section" key={i}>
                          {sec.title && <h3>{sec.title}</h3>}
                          {sec.text.map((t, j) => <p key={j}>{t}</p>)}
                        </div>
                      ))}
                      {shipSections.length > 1 && (
                        <Disclosure summary="Подробнее о теплоходе">
                          {shipSections.slice(1).map((sec, i) => (
                            <div className="cp-ship-section" key={i}>
                              {sec.title && <h3>{sec.title}</h3>}
                              {sec.text.map((t, j) => <p key={j}>{t}</p>)}
                            </div>
                          ))}
                        </Disclosure>
                      )}
                    </div>
                  ) : shipText.length > 0 && (
                    <div className="cp-card">
                      {shipText.slice(0, 2).map((text, index) => <p key={index}>{text}</p>)}
                      {shipText.length > 2 && (
                        <Disclosure summary="Читать полностью">
                          {shipText.slice(2).map((text, index) => <p key={index}>{text}</p>)}
                        </Disclosure>
                      )}
                    </div>
                  )}
                  <div className="cp-card">
                    {ship && (
                      <>
                        <dl className="cp-specs">
                          {ship.type && <div><dt>Тип</dt><dd>{ship.type}</dd></div>}
                          {ship.stars > 0 && <div><dt>Класс</dt><dd><Stars n={ship.stars} /></dd></div>}
                          {ship.passengers ? <div><dt>Пассажиров</dt><dd>{ship.passengers}</dd></div> : null}
                          {ship.length ? <div><dt>Длина</dt><dd>{ship.length} м</dd></div> : null}
                          {ship.width ? <div><dt>Ширина</dt><dd>{ship.width} м</dd></div> : null}
                          {ship.operator && <div><dt>Оператор</dt><dd>{ship.operator}</dd></div>}
                        </dl>
                        {ship.decks.length > 0 && (
                          <>
                            <h3>Палубы</h3>
                            <ul className="cp-decks">{ship.decks.map((deck) => <li key={deck}>{deck}</li>)}</ul>
                          </>
                        )}
                      </>
                    )}
                    {c.ship && <Link className="btn btn-outline" href={shipPath(c.ship)}>Все круизы на этом судне</Link>}
                  </div>
                  {ship && ship.crew.length > 0 && (
                    <div className="cp-card">
                      <h3>Команда</h3>
                      <ul className="cp-crew">
                        {ship.crew.map((m) => (
                          <li key={m.role}>
                            <span className="cp-crew__photo">{m.photo ? <CruisePhoto src={m.photo} alt={m.name} sizes="64px" /> : null}</span>
                            <span><small>{m.role}</small><b>{m.name}</b></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) }] : []),

          ...(details?.deckScheme ? [{ id: "cr-scheme", label: "Схема палуб", content: (
            <section aria-labelledby="cr-scheme-title">
              <h2 id="cr-scheme-title">Схема палуб</h2>
              <div className="cp-scheme">
                {/* Схема Infoflot: SVG (чёткая при любом масштабе) или картинка судна. Обычный img: файл внешний и векторный. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={details.deckScheme.svg ?? details.deckScheme.image!} alt={`Схема палуб: ${vessel.toLowerCase()} «${shipName ?? ""}»`} loading="lazy" decoding="async" />
              </div>
              <p className="cp-scheme__open">
                <a href={details.deckScheme.svg ?? details.deckScheme.image!} target="_blank" rel="noopener">Открыть схему в полном размере</a>
              </p>
            </section>
          ) }] : []),

          ...(hasIncluded ? [{ id: "cr-included", label: "Что включено", content: <CruiseInclusions {...details!} /> }] : []),
          ...(hasOffers ? [{ id: "cr-offers", label: "Скидки и условия", content: <CruiseOffers {...details!} /> }] : []),

          ...(otherDates.length > 0 ? [{ id: "cr-dates", label: "Другие даты", content: (
            <section className="departure-dates" aria-labelledby="departure-dates-title">
              <h2 id="departure-dates-title">Этот маршрут в другие даты</h2>
              <p className="departure-dates__lead">Тот же теплоход и маршрут.</p>
              <ul className="departure-dates__list">
                {/* Все даты маршрута по порядку, открытый заезд на своём месте в хронологии (раньше он стоял первым). */}
                {[{ ...c, id, current: true }, ...otherDates.map((it: object) => ({ ...it, current: false }))]
                  .sort((a: { start: string }, b: { start: string }) => a.start.localeCompare(b.start))
                  .map((it: { id: number; start: string; days: number; price: number; free?: number; current: boolean }) => it.current ? (
                  <li key={it.id} className="departure-dates__current">
                    <span className="departure-dates__when"><b>{dateRange(it.start, it.days)}</b><small>{daysText(it.days)} · вы смотрите этот заезд</small></span>
                    <span className="departure-dates__price">от <Price value={it.price} /></span>
                    <span className="badge badge--peach">Выбран</span>
                  </li>
                ) : (
                  <li key={it.id}>
                    <span className="departure-dates__when"><b>{dateRange(it.start, it.days)}</b><small>{daysText(it.days)}{it.free ? ` · ${cabinsText(it.free).toLowerCase()}` : ""}</small></span>
                    <span className="departure-dates__price">от <Price value={it.price} /></span>
                    <Link href={cruisePath(it.id)} aria-label={`Смотреть круиз ${dateRange(it.start, it.days)}`} className="departure-dates__link">
                      Смотреть
                      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) }] : []),

          ...(hasDocs ? [{ id: "cr-docs", label: "Документы", content: (
            <section aria-labelledby="cr-docs-title">
              <h2 id="cr-docs-title">Документы</h2>
              <div className="cp-docs">
                {details!.docs.pdf && <a className="btn btn-outline" href={details!.docs.pdf} target="_blank" rel="noopener"><DocIcon kind="file" />Программа круиза, PDF</a>}
                {details!.docs.doc && <a className="btn btn-outline" href={details!.docs.doc} target="_blank" rel="noopener"><DocIcon kind="file" />Программа круиза, DOC</a>}
                {details!.docs.map && <a className="btn btn-outline" href={details!.docs.map} target="_blank" rel="noopener"><DocIcon kind="map" />Карта маршрута</a>}
              </div>
            </section>
          ) }] : []),

        ]} />

        {!hasProgram && (
          <div className="cp-program-notice">
            <p>Программа круиза уточняется.</p>
            <a href={CONTACTS.phones[0].href}>Узнать подробности по телефону</a>
          </div>
        )}

        <section className="cp-booking" id="cr-booking" aria-labelledby="cr-booking-title">
          <div className="cp-booking__intro">
            <h2 id="cr-booking-title">Заявка на круиз</h2>
            <p className="cp-booking__route">{c.route}</p>
            <p className="cp-booking__trip">{dateRange(c.start, c.days)} · {daysText(c.days)}</p>
            <p className="cp-booking__price">от <Price value={c.price} /></p>
            <p className="cp-booking__note">{details ? "Менеджер подтвердит наличие мест и итоговую стоимость." : "Менеджер уточнит программу, наличие мест и стоимость."}</p>
            {shipPhoto && (
              <div className="cp-booking__photo" aria-hidden="true">
                <CruisePhoto src={shipPhoto} alt="" sizes="(max-width: 1200px) 38vw, 420px" />
              </div>
            )}
          </div>
          <div className="cp-booking__form">
            <LeadForm cruiseId={id} cruise={name} cabins={requestCategories.map(({ name }) => name)} accommodation={requestCategories.some(({ hotel }) => hotel)} />
          </div>
        </section>

        {/* Как на корпсайте под формой: «Рекомендуем» (похожие круизы лентой) и «Смотрите также» (разделы каталога). */}
        <div className="cp-cross">
          <CruiseSimilar items={similar} photoOf={(sid) => (sid ? catalogShips.get(sid)?.photo : undefined)} />
          {related.length > 0 && (
            <nav className="cp-related" aria-label="Смотрите также">
              <span>Смотрите также</span>
              {related.map((l) => <Link key={l.href} href={l.href}>{l.name}</Link>)}
            </nav>
          )}
        </div>
      </div>

      <CruiseMobileAction price={c.price} actionLabel={actionLabel} lead={{ ...lead, level: "cruise" }} />
      <PageTrail items={[{ label: "Главная", href: "/" }, { label: c.sea ? "Морские круизы" : "Круизы", href: c.sea ? "/morskie-kruizy" : "/kruizy" }, { label: c.route }]} />
    </div>
  );
}
