import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import Price from "@/components/cruise/Price";
import type { Metadata } from "next";
import CruiseMobileAction from "@/components/cruise/CruiseMobileAction";
import CruiseGallery, { type GalleryImage } from "@/components/cruise/CruiseGallery";
import CruiseProgram from "@/components/cruise/CruiseProgram";
import CruiseCabins from "@/components/cruise/CruiseCabins";
import RouteOverview from "@/components/cruise/RouteOverview";
import Link from "next/link";
import { notFound } from "next/navigation";

import "@/styles/cruise-page.css";
import LeadForm from "@/components/cruise/LeadForm";
import { fetchCruiseDetails } from "@/lib/cruises/api";
import { cabinsText, daysText, dateRu, dateRange, endDate, rub, rubPerPerson } from "@/lib/cruises/format";
import { shipPath, cruisePath } from "@/lib/cruises/landings";
import { getCatalog } from "@/lib/cruises/server";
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
  const otherDates = c.ship ? catalog.search({ ship: [c.ship.id], fromDay: c.start, minFree: 1, limit: catalog.total }).items
    .filter((it: { id: number; route: string }) => it.id !== id && it.route === c.route).slice(0, 4) : [];

  /* Галерея: фото теплохода из каталога (локальное, всегда есть), затем фото круиза и снимки судна из API. */
  const seen = new Set<string>();
  const gallery: GalleryImage[] = [];
  const add = (src: string | undefined, alt: string) => { if (src && !seen.has(src)) { seen.add(src); gallery.push({ src, alt }); } };
  add(c.ship?.photo, `${vessel} ${c.ship?.name ?? ""}`);
  details?.gallery.forEach((u) => add(u, `${vessel} ${c.ship?.name ?? ""}`));
  ship?.photos.slice(0, 10).forEach((p) => add(p.url, p.caption || `${vessel} ${ship.name}`));

  const hasProgram = !!details?.ports.length;
  const hasCabins = !!details?.cabins.length;
  const hasIncluded = !!(details?.include.length || details?.additional.length);
  const hasOffers = !!(details?.discounts.length || details?.offers.length);
  const hasDocs = !!(details?.docs.pdf || details?.docs.doc || details?.docs.map);
  const shipText = ship?.text ?? [];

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
    <>
      <JsonLd data={graph} />
      <div className="container cat-head">
        <PageBack listing />
        <h1 className="cat-head__title cruise-route-title">{c.route}</h1>
        <p className="cat-head__lead">
          {dateRu(c.start)} — {dateRu(end)} · {daysText(c.days)}
          {c.ship ? ` · ${vessel.toLowerCase()} «${c.ship.name}»` : ""}
        </p>
      </div>

      <div className="container cp-top">
        <CruiseGallery images={gallery} priority />
        <aside className="cp-summary" aria-label="Кратко о круизе">
          <div className="cp-summary__price">
            <small>Стоимость</small>
            <b>
              от <Price value={c.price} />
            </b>
            {!c.sea && c.free > 0 && <small>{cabinsText(c.free)}</small>}
          </div>
          <dl>
            <div>
              <dt>Отправление</dt>
              <dd>
                {dateRu(c.start)}
                {c.time ? `, ${c.time}` : ""}
                {c.city ? ` · ${c.city}` : ""}
              </dd>
            </div>
            <div>
              <dt>Возвращение</dt>
              <dd>{dateRu(end)}</dd>
            </div>
            <div>
              <dt>Длительность</dt>
              <dd>{daysText(c.days)}</dd>
            </div>
            <div>
              <dt>{vessel}</dt>
              <dd>{c.ship ? <Link href={shipPath(c.ship)}>{c.ship.name}{c.ship.stars ? ` · ${c.ship.stars}★` : ""}</Link> : "—"}</dd>
            </div>
            {c.rivers.length > 0 && (
              <div>
                <dt>{c.sea ? "Моря" : "Реки"}</dt>
                <dd>
                  {c.rivers.map((r: string, i: number) => (
                    <span key={r}>
                      {i > 0 && ", "}
                      {c.sea ? r : <Link href={`/kruizy/${slugify(r)}`}>{r}</Link>}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {details?.capacity && !c.sea && (
              <div>
                <dt>Мест на борту</dt>
                <dd>{details.capacity.total} кают, свободно {details.capacity.free}</dd>
              </div>
            )}
          </dl>
          <div className="cp-summary__actions">
            <a className="btn" href="#cr-booking">Оставить заявку</a>
            <a className="btn btn-outline" href={CONTACTS.phones[0].href}>Позвонить {CONTACTS.phones[0].label}</a>
          </div>
          <p className="cp-summary__note">Окончательная цена зависит от категории каюты и состава путешественников.</p>
        </aside>
      </div>

      <nav className="container cr__nav" aria-label="Содержание круиза">
        <a href="#cr-route">Маршрут</a>
        {hasProgram && <a href="#cr-program">Программа</a>}
        {ship && <a href="#cr-ship">{vessel}</a>}
        {hasCabins && <a href="#cr-cabins">Каюты и цены</a>}
        {hasIncluded && <a href="#cr-included">Что включено</a>}
        {hasOffers && <a href="#cr-offers">Скидки</a>}
        {otherDates.length > 0 && <a href="#cr-dates">Другие даты</a>}
        <a href="#cr-booking">Заявка</a>
      </nav>

      <div className="container cp">
        <RouteOverview stops={stops} />

        {hasProgram && (
          <section id="cr-program" aria-labelledby="cr-program-title">
            <h2 id="cr-program-title">Программа круиза</h2>
            <CruiseProgram ports={details!.ports} startDay={c.start} />
          </section>
        )}

        {ship && (
          <section id="cr-ship" aria-labelledby="cr-ship-title">
            <h2 id="cr-ship-title">{vessel} «{ship.name}»</h2>
            <div className="cp-ship">
              <div className="cp-card">
                {shipText.slice(0, 2).map((p, i) => <p key={i}>{p}</p>)}
                {shipText.length > 2 && (
                  <details>
                    <summary>Читать полностью</summary>
                    {shipText.slice(2).map((p, i) => <p key={i}>{p}</p>)}
                  </details>
                )}
                {shipText.length === 0 && <p>Описание судна уточняйте у менеджера.</p>}
              </div>
              <div className="cp-card">
                <dl className="cp-specs">
                  {ship.stars > 0 && <div><dt>Класс</dt><dd>{ship.stars}★</dd></div>}
                  {ship.passengers ? <div><dt>Пассажиров</dt><dd>{ship.passengers}</dd></div> : null}
                  {ship.length ? <div><dt>Длина</dt><dd>{ship.length} м</dd></div> : null}
                  {ship.width ? <div><dt>Ширина</dt><dd>{ship.width} м</dd></div> : null}
                  {ship.operator && <div><dt>Оператор</dt><dd>{ship.operator}</dd></div>}
                </dl>
                {ship.decks.length > 0 && (
                  <>
                    <h3>Палубы</h3>
                    <ul className="cp-decks">{ship.decks.map((d) => <li key={d}>{d}</li>)}</ul>
                  </>
                )}
                {c.ship && <Link className="btn btn-outline" href={shipPath(c.ship)}>Все круизы на этом судне</Link>}
              </div>
            </div>
          </section>
        )}

        {hasCabins && (
          <section id="cr-cabins" aria-labelledby="cr-cabins-title">
            <h2 id="cr-cabins-title">Каюты и цены</h2>
            <CruiseCabins cabins={details!.cabins} />
            {details?.dues && (details.dues.port || details.dues.service || details.dues.fuel) ? (
              <p className="cp-dues">
                Сборы: {[details.dues.port && `портовый ${rub(details.dues.port)}`, details.dues.service && `сервисный ${rub(details.dues.service)}`, details.dues.fuel && `топливный ${rub(details.dues.fuel)}`].filter(Boolean).join(", ")}.
              </p>
            ) : null}
          </section>
        )}

        {hasIncluded && (
          <section id="cr-included" aria-labelledby="cr-included-title">
            <h2 id="cr-included-title">Что включено в стоимость</h2>
            <div className="cp-included">
              {details!.include.length > 0 && (
                <div className="cp-card">
                  <h3>Включено</h3>
                  <ul className="cp-list">{details!.include.slice(0, 24).map((l, i) => <li key={i}>{l}</li>)}</ul>
                </div>
              )}
              {details!.additional.length > 0 && (
                <div className="cp-card">
                  <h3>Оплачивается отдельно</h3>
                  <ul className="cp-list cp-list--no">{details!.additional.slice(0, 24).map((l, i) => <li key={i}>{l}</li>)}</ul>
                </div>
              )}
            </div>
          </section>
        )}

        {hasOffers && (
          <section id="cr-offers" aria-labelledby="cr-offers-title">
            <h2 id="cr-offers-title">Скидки и условия</h2>
            {details!.discounts.length > 0 && <ul className="cp-chips">{details!.discounts.map((d) => <li key={d}>{d}</li>)}</ul>}
            <div className="cp-offers">
              {details!.offers.map((o) => (
                <details key={o.title} className="cp-offer">
                  <summary>{o.title}</summary>
                  <div className="cp-offer__body">{o.text.map((p, i) => <p key={i}>{p}</p>)}</div>
                </details>
              ))}
            </div>
          </section>
        )}

        {otherDates.length > 0 && (
          <section className="departure-dates" id="cr-dates" aria-labelledby="departure-dates-title">
            <h2 id="departure-dates-title">Этот маршрут в другие даты</h2>
            <p className="departure-dates__lead">Тот же теплоход и маршрут.</p>
            <ul className="departure-dates__list">
              <li className="departure-dates__current"><span><b>{dateRange(c.start, c.days)}</b><small>Вы смотрите этот заезд</small></span><span>от <Price value={c.price} /></span><span>Выбран</span></li>
              {otherDates.map((it: { id: number; start: string; days: number; price: number }) => (
                <li key={it.id}><span><b>{dateRange(it.start, it.days)}</b><small>{daysText(it.days)}</small></span><span>от <Price value={it.price} /></span><Link href={cruisePath(it.id)} aria-label={`Смотреть круиз ${dateRange(it.start, it.days)}`} className="departure-dates__link">Смотреть <span aria-hidden="true">→</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        {hasDocs && (
          <section id="cr-docs" aria-labelledby="cr-docs-title">
            <h2 id="cr-docs-title">Документы</h2>
            <div className="cp-docs">
              {details!.docs.pdf && <a className="btn btn-outline" href={details!.docs.pdf} target="_blank" rel="noopener">Программа круиза, PDF</a>}
              {details!.docs.doc && <a className="btn btn-outline" href={details!.docs.doc} target="_blank" rel="noopener">Программа круиза, DOC</a>}
              {details!.docs.map && <a className="btn btn-outline" href={details!.docs.map} target="_blank" rel="noopener">Карта маршрута</a>}
            </div>
          </section>
        )}

        {!details && (
          <p style={{ color: "var(--muted)" }}>
            Подробную программу и цены по категориям кают пришлём по запросу: позвоните {CONTACTS.phones[0].label} или оставьте заявку.
          </p>
        )}

        <section className="cp-booking" id="cr-booking" aria-labelledby="cr-booking-title">
          <h2 id="cr-booking-title">Заявка на круиз</h2>
          <div className="cp-booking__card">
            <p className="cp-booking__trip">
              {dateRu(c.start)} · {daysText(c.days)}
              {c.ship ? ` · ${vessel.toLowerCase()} «${c.ship.name}»` : ""} · от <Price value={c.price} />
            </p>
            <LeadForm cruiseId={id} cruise={name} cabins={details?.cabins.map((k) => k.name) ?? []} />
            <p className="cp-booking__note">Окончательная стоимость зависит от категории каюты и состава путешественников. Заявка не является бронированием.</p>
          </div>
        </section>
      </div>

      <CruiseMobileAction price={c.price} />
      <PageTrail items={[{ label: "Главная", href: "/" }, { label: c.sea ? "Морские круизы" : "Круизы", href: c.sea ? "/morskie-kruizy" : "/kruizy" }, { label: c.route }]} />
    </>
  );
}
