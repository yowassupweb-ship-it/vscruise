import Price from "@/components/cruise/Price";
import OfficeContacts from "@/components/Contacts/OfficeContacts";
import AboutCompany from "@/components/About/AboutCompany";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import PhotoTile from "@/components/cruise/PhotoTile";
import { CruiseInquiryForm } from "@/components/CallbackModal/CallbackModal";
import InquiryIllustration from "@/components/cruise/InquiryIllustration";
import QuickSearch from "@/components/cruise/QuickSearch";
import HomeHeroGallery from "@/components/cruise/HomeHeroGallery";
import HomeOffers from "@/components/cruise/HomeOffers";
import type { Dict } from "@/lib/cruises/server";
import Disclosure from "@/components/cruise/Disclosure";
import CancellationAnswer from "@/components/cruise/CancellationAnswer";
import Reveal from "@/components/Reveal/Reveal";
import { JsonLd, faqNode, webPageNode } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { landingEditorial, landingIndexable, pageMetadata } from "@/lib/cruises/seo";
import { cruisePath, dataLandings } from "@/lib/cruises/landings";
import { dictFor, getCatalog, todayIso } from "@/lib/cruises/server";
import { IS_COMBINED, IS_LAVOYAGE } from "@/lib/cruises/source";
import { shipCover } from "@/lib/cruises/ship-covers";
import { dateRange, daysText, plural, rubPerPerson } from "@/lib/cruises/format";
import { CANCELLATION_FAQ, FAQ } from "@/lib/cruises/content";
import { promotionDate } from "@/lib/cruises/promotions";

const TITLE = "Речные круизы по России на теплоходах";
const DESCRIPTION =
  "Речные круизы на теплоходах: Волга, Кама, Енисей, Лена, Дон, Нева. Расписание, цены, свободные каюты и бронирование онлайн. «Вокруг света» — с 1995 года.";

const FEATURED_SHIPS = [
  { id: 927, photo: "https://booking.infoflot.com/Uploads/4/c/0/4c03dd59ed5e5a6a8ebe37355c8ce514d48bea21.jpg" },
  { id: 478, photo: "https://booking.infoflot.com/Uploads/2/0/2/2029ab3c9f425b14cda1b98f00e25fd77ee47085.jpg" },
  { id: 265, photo: "https://booking.infoflot.com/Uploads/9/a/6/9a67605b8a8112830dd7a71b73c905816012f849.jpg" },
  { id: 26, photo: "https://booking.infoflot.com/Uploads/9/8/5/985d294538c0918a1d8d11f85ecbf8f4f340ccb5.jpg" },
];

export const metadata: Metadata = pageMetadata({ path: "/", title: TITLE, description: DESCRIPTION });

const BUDGETS = [15000, 30000, 60000, 100000];

export default async function HomePage() {
  await connection();
  const [catalog, editorial] = await Promise.all([getCatalog(), landingEditorial()]);
  const today = todayIso();
  const offersToday = promotionDate();
  const base = catalog.search({ fromDay: today, minFree: 1, sea: false, limit: 1 });
  /* Первые карточки выдачи на главной: склеены по судну, маршруту и длительности, как в каталоге. base считает заезды (пороги посадочных). */
  const departures = catalog.search({ fromDay: today, minFree: 1, sea: false, limit: 6, group: true, promotionDate: offersToday });

  const rank = (key: "river" | "city", id: number) => (base.facets[key] as Record<number, number>)[id] ?? 0;
  const landings = dataLandings(catalog.dict);
  const rivers = landings
    .filter((l) => l.kind === "river" && landingIndexable(l, rank("river", l.preset.river![0]), editorial))
    .sort((a, b) => rank("river", b.preset.river![0]) - rank("river", a.preset.river![0]))
    .slice(0, 12);
  const cities = landings
    .filter((l) => l.kind === "city" && landingIndexable(l, rank("city", l.preset.city![0]), editorial))
    .sort((a, b) => rank("city", b.preset.city![0]) - rank("city", a.preset.city![0]))
    .slice(0, 12);
  const ships = new Map((catalog.dict as Dict).ships.map((ship) => [ship.id, ship]));
  /* Баннер: избранные теплоходы и суда с заездами в продаже и доступными обложками.
     Стартовый кадр выбирается на запросе, чтобы браузер мог сразу предзагрузить его. */
  const inSale = base.facets.ship as Record<number, number>;
  const featuredIds = new Set(FEATURED_SHIPS.map((f) => f.id));
  const heroShips = [
    ...FEATURED_SHIPS.flatMap(({ id, photo }) => (ships.get(id) ? [{ ship: ships.get(id)!, photo }] : [])),
    /* Фото — официальная обложка судна (ship-covers.json). В каталоге у судна лежит фото маршрута (город, музей, усадьба):
       с ним баннер подписывал «Теплоход «Кронштадт»» под снимком деревянного терема. Судно без обложки в баннер не идёт. */
    ...[...ships.values()]
      .filter((s) => !featuredIds.has(s.id) && (inSale[s.id] ?? 0) > 0)
      .map((s) => ({ ship: s, photo: shipCover(s.id).photo || (IS_LAVOYAGE || IS_COMBINED ? s.photo : undefined) }))
      .filter((x): x is { ship: typeof x.ship; photo: string } => !!x.photo)
      .sort((a, b) => inSale[b.ship.id] - inSale[a.ship.id]),
  ];
  const heroImages = heroShips.map(({ ship, photo }) => {
    const caption = `Теплоход «${ship.name}»`;
    /* Подпись ведёт в выдачу с фильтром по этому судну (как выбор в «Теплоходе» под поиском), а не на страницу судна. */
    return { src: photo, alt: caption, caption, stars: ship.stars, href: `/kruizy?teplohod=${ship.id}` };
  });
  const fallbackPhoto = heroImages[0]?.src || "/assets/img/hero3.jpg";
  const heroStart = Math.floor(Math.random() * Math.max(1, heroImages.length));
  const seaFound = catalog.search({ fromDay: today, minFree: 1, sea: true, limit: 1 });
  const seaShip = seaFound.items?.[0]?.ship ? ships.get(seaFound.items[0].ship.id) : undefined;
  const seaPhoto = seaShip?.photo || fallbackPhoto;
  const journeyPhotos = [0, 1, 2].map((i) => heroImages[i % Math.max(1, heroImages.length)]?.src || fallbackPhoto);
  const journeys = [
    { title: "На несколько дней", period: "2–4 дня", from: 2, to: 4, photo: journeyPhotos[0] },
    { title: "На неделю", period: "5–7 дней", from: 5, to: 7, photo: journeyPhotos[1] },
    { title: "До двух недель", period: "8–14 дней", from: 8, to: 14, photo: journeyPhotos[2] },
  ].map((j) => ({ ...j, result: catalog.search({ fromDay: today, minFree: 1, daysMin: j.from, daysMax: j.to, limit: 1 }) })).filter((j) => j.result.count > 0);

  /* Мозаика направлений: реки и города по числу заездов; у каждого своё фото (ближайший заезд, судно не повторяется). */
  const used = new Set<string>();
  const destinations = [...rivers, ...cities]
    .map((l) => {
      const found = catalog.search({ ...l.preset, fromDay: today, minFree: 1, sea: false, limit: 1 });
      const ship = found.items[0]?.ship ? ships.get(found.items[0].ship.id) : undefined;
      return { l, count: found.count as number, price: found.price as { min: number } | null, photo: ship?.photo as string | undefined };
    })
    .filter((d) => d.photo && landingIndexable(d.l, d.count, editorial))
    .sort((a, b) => b.count - a.count)
    .filter((d) => (used.has(d.photo!) ? false : (used.add(d.photo!), true)))
    .slice(0, 8);
  const shown = new Set(destinations.map((d) => d.l.path));
  const moreLinks = [...rivers, ...cities].filter((l) => !shown.has(l.path)).slice(0, 18);

  /* «Горящие» предложения: заезды с самыми большими скидками по всему расписанию; одно судно один раз. Зимой скидок нет,
     поэтому окно по датам не ограничиваем (ближайшие большие скидки бывают и через полгода). */
  const hotSeen = new Set<number>();
  const hot = (catalog.search({ fromDay: today, minFree: 1, sea: false, limit: catalog.total }).items as Array<{
    id: number; start: string; days: number; price: number; discount: number; ship?: { id: number; name: string };
  }>)
    .filter((it) => it.ship && it.discount >= 30 && it.discount < 100 && shipCover(it.ship.id).photo)
    .sort((a, b) => b.discount - a.discount || a.price - b.price)
    .filter((it) => (hotSeen.has(it.ship!.id) ? false : (hotSeen.add(it.ship!.id), true)))
    .slice(0, 4);

  /* «Круиз по бюджету»: пороги цены за человека. */
  const budgets = BUDGETS.map((max) => ({ max, found: catalog.search({ fromDay: today, minFree: 1, sea: false, priceMax: max, limit: 1 }) }))
    .filter((b) => b.found.count > 0);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [webPageNode({ path: "/", name: TITLE, description: DESCRIPTION }), faqNode(FAQ.map(({ q, a }) => ({ q, a: a.join(" ") })))],
  };

  return (
    <>
      <JsonLd data={graph} />
      <section className="hero-c">
        <div className="container">
          <HomeHeroGallery images={heroImages} initialIndex={heroStart} />
          <QuickSearch today={today} dict={dictFor(catalog, false)} initial={departures}>
            <div className="home-intro">
              <h1>Речные круизы по России</h1>
              <p>Выберите маршрут, даты и теплоход.</p>
            </div>
            <nav className="home-promos" aria-label="Подобрать круиз по длительности">
              {journeys.map((j) => (
                <PhotoTile
                  key={j.from}
                  variant="promo"
                  href={`/kruizy?dn_ot=${j.from}&dn_do=${j.to}`}
                  photo={j.photo}
                  title={j.title}
                  sub={`${j.period} · ${j.result.count.toLocaleString("ru-RU")} ${plural(j.result.count, "заезд", "заезда", "заездов")}${j.result.price ? `
от ${rubPerPerson(j.result.price.min)}` : ""}`}
                  sizes="(max-width: 700px) 50vw, 280px"
                />
              ))}
              <PhotoTile variant="promo" href="/morskie-kruizy" photo={seaPhoto} title="Морские круизы" sub="Лайнеры по морям мира" label="Выбрать лайнер" sizes="(max-width: 700px) 50vw, 280px" />
            </nav>
            <HomeOffers catalog={catalog} today={today} offersToday={offersToday} />
            {destinations.length > 0 && (
              <section className="home-block" aria-labelledby="home-destinations">
                <h2 id="home-destinations">Куда отправиться</h2>
                <div className="bento">
                  {destinations.map((d, i) => (
                    <PhotoTile
                      key={d.l.path}
                      href={d.l.path}
                      photo={d.photo}
                      title={d.l.label}
                      sub={`${d.count.toLocaleString("ru-RU")} ${plural(d.count, "заезд", "заезда", "заездов")}${d.price ? ` · от ${rubPerPerson(d.price.min)}` : ""}`}
                      sizes={i === 0 || i === 5 ? "(max-width: 700px) 100vw, 600px" : "(max-width: 700px) 50vw, 300px"}
                    />
                  ))}
                </div>
                {moreLinks.length > 0 && (
                  <ul className="home-more" aria-label="Другие направления">
                    {moreLinks.map((l) => (
                      <li key={l.path}><Link href={l.path}>{l.label}</Link></li>
                    ))}
                    <li><Link href="/kruizy/vyhodnogo-dnya">Круизы выходного дня</Link></li>
                    <li><Link href="/teplohody">Все теплоходы</Link></li>
                    <li><Link href="/napravleniya">Все направления</Link></li>
                  </ul>
                )}
              </section>
            )}
          </QuickSearch>
        </div>
      </section>

      {hot.length > 0 && (
        <Reveal>
          <section className="sec" aria-labelledby="home-hot">
            <div className="container">
              <h2 id="home-hot">«Горящие» предложения</h2>
              <p className="sec__lead">Заезды с самыми большими скидками. Мест на них обычно немного.</p>
              <div className="hot">
                {hot.map((it) => (
                  <PhotoTile
                    key={it.id}
                    href={cruisePath(it.id)}
                    photo={shipCover(it.ship!.id).photo}
                    title={`Скидка до ${it.discount}%`}
                    sub={`«${it.ship!.name}»
${dateRange(it.start, it.days)}, ${daysText(it.days)}
от ${rubPerPerson(it.price)}`}
                    sizes="(max-width: 700px) 50vw, 280px"
                  />
                ))}
              </div>
            </div>
          </section>
        </Reveal>
      )}

      {budgets.length > 0 && (
        <Reveal>
          <section className="sec" aria-labelledby="home-budget">
            <div className="container">
              <h2 id="home-budget">Круиз по бюджету</h2>
              <ul className="picks picks--budget">
                {budgets.map((b) => (
                  <li key={b.max}>
                    <Link href={`/kruizy?cena_do=${b.max}`} className="pick">
                      <small>Цена за человека</small>
                      <b>до {b.max.toLocaleString("ru-RU")} ₽</b>
                      <span className="pick__meta">{b.found.count.toLocaleString("ru-RU")} {plural(b.found.count, "заезд", "заезда", "заездов")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </Reveal>
      )}

      <Reveal>
        <section className="sec sec--alt" id="faq" aria-labelledby="home-faq-title">
          <div className="container faq">
            <h2 id="home-faq-title">Ответы на вопросы</h2>
            {FAQ.map((f) => (
              <Disclosure key={f.q} summary={f.q}>
                {f === CANCELLATION_FAQ ? <CancellationAnswer /> : f.a.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </Disclosure>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="sec" id="home-inquiry" aria-labelledby="home-inquiry-title">
          <div className="container">
            <div className="panel home-inquiry">
              <div className="home-inquiry__intro">
                <h2 id="home-inquiry-title">Не нашли подходящий круиз?</h2>
                <p>Напишите нам, и мы поможем подобрать маршрут.</p>
                <InquiryIllustration />
              </div>
              <CruiseInquiryForm />
            </div>
          </div>
        </section>
      </Reveal>

      <section className="sec" id="home-contacts-section" aria-labelledby="home-contacts">
        <div className="container">
          <h2 id="home-contacts">Контакты</h2>
          <OfficeContacts headingLevel={3} />
        </div>
      </section>
      <AboutCompany />
    </>
  );
}
