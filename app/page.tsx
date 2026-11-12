import Price from "@/components/cruise/Price";
import type { Metadata } from "next";
import Link from "next/link";

import QuickSearch from "@/components/cruise/QuickSearch";
import CruisePhoto from "@/components/cruise/CruisePhoto";
import type { Dict } from "@/lib/cruises/server";
import Reveal from "@/components/Reveal/Reveal";
import { JsonLd, faqNode, webPageNode } from "@/lib/schema";
import { DEFAULT_OG_IMAGES, OG_COMMON, SITE_URL, CONTACTS } from "@/lib/site";
import { MIN_INDEXABLE, dataLandings } from "@/lib/cruises/landings";
import { getCatalog, todayIso } from "@/lib/cruises/server";
import { plural } from "@/lib/cruises/format";
import { FAQ } from "@/lib/cruises/content";

const TITLE = "Речные круизы по России: расписание и цены 2026–2027";
const DESCRIPTION =
  "Речные круизы на теплоходах: Волга, Кама, Енисей, Лена, Дон, Нева. Расписание, цены, свободные каюты и бронирование онлайн. «Вокруг света» — с 1995 года.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} — Вокруг света` },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { ...OG_COMMON, title: TITLE, description: DESCRIPTION, url: SITE_URL, images: DEFAULT_OG_IMAGES },
};

const STEPS = [
  { t: "Выберите круиз", d: "Фильтруйте по реке, дате, длительности и цене: система сразу покажет подходящие заезды." },
  { t: "Оставьте заявку", d: "Укажите каюту и состав группы. Менеджер подтвердит наличие мест и цену." },
  { t: "Оплатите удобным способом", d: "В офисе, по счёту, по QR-коду или ссылкой банковской картой." },
  { t: "Получите документы", d: "Путёвку и договор отправим на почту или выдадим в офисе." },
];

export default async function HomePage() {
  const catalog = await getCatalog();
  const today = todayIso();
  const base = catalog.search({ fromDay: today, minFree: 1, limit: 6 });

  const rank = (key: "river" | "city", id: number) => (base.facets[key] as Record<number, number>)[id] ?? 0;
  const landings = dataLandings(catalog.dict);
  const rivers = landings
    .filter((l) => l.kind === "river" && rank("river", l.preset.river![0]) >= MIN_INDEXABLE)
    .sort((a, b) => rank("river", b.preset.river![0]) - rank("river", a.preset.river![0]))
    .slice(0, 12);
  const cities = landings
    .filter((l) => l.kind === "city" && rank("city", l.preset.city![0]) >= MIN_INDEXABLE)
    .sort((a, b) => rank("city", b.preset.city![0]) - rank("city", a.preset.city![0]))
    .slice(0, 12);
  const heroShip = catalog.dict.ships.find((s: {photo:string})=>s.photo);
  const journeys = [
    { title:"На несколько дней", period:"2–4 дня", from:2, to:4 },
    { title:"На неделю", period:"5–7 дней", from:5, to:7 },
    { title:"До двух недель", period:"8–14 дней", from:8, to:14 },
  ].map(j=>({...j,result:catalog.search({fromDay:today,minFree:1,daysMin:j.from,daysMax:j.to,limit:1})})).filter(j=>j.result.count>0);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [webPageNode({ path: "/", name: TITLE, description: DESCRIPTION }), faqNode(FAQ)],
  };

  return (
    <>
      <JsonLd data={graph} />
      <section className="hero-c">
        <div className="container">
          <h1>
            Речные круизы по России
          </h1>
          <p className="hero-c__lead">
            Выберите маршрут, даты и теплоход.
          </p>
          {heroShip && <figure className="hero-c__scene"><CruisePhoto src={heroShip.photo} alt={`Теплоход «${heroShip.name}» на реке`} sizes="(max-width: 1280px) 100vw, 1280px" priority/><figcaption>Теплоход «{heroShip.name}»</figcaption></figure>}
          <QuickSearch today={today} dict={catalog.dict as Dict} initial={base}>
          <nav className="home-curations home-curations--journeys" aria-label="Подобрать круиз по длительности">
            {journeys.map(j=><Link key={j.from} href={`/kruizy?dn_ot=${j.from}&dn_do=${j.to}`}><span className="journey-choice__period">{j.period}</span><b>{j.title}</b><span className="journey-choice__count">{j.result.count.toLocaleString("ru-RU")} {plural(j.result.count,"заезд","заезда","заездов")}</span>{j.result.price&&<span className="journey-choice__price">от <Price value={j.result.price.min}/></span>}</Link>)}
          </nav>
          </QuickSearch>
        </div>
      </section>


      <Reveal>
        <section className="sec sec--alt">
          <div className="container">
            <h2>Круизы по рекам</h2>
            <ul className="tiles">
              {rivers.map((l) => (
                <li key={l.path}>
                  <Link className="tile" href={l.path}>
                    <span>{l.label}</span>
                    <small>{rank("river", l.preset.river![0])}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="sec">
          <div className="container">
            <h2>Города отправления</h2>
            <ul className="tiles">
              {cities.map((l) => (
                <li key={l.path}>
                  <Link className="tile" href={l.path}>
                    <span>{l.label}</span>
                    <small>{rank("city", l.preset.city![0])}</small>
                  </Link>
                </li>
              ))}
              <li>
                <Link className="tile" href="/kruizy/vyhodnogo-dnya">
                  <span>Круизы выходного дня</span>
                </Link>
              </li>
              <li>
                <Link className="tile" href="/teplohody">
                  <span>Все теплоходы</span>
                </Link>
              </li>
            </ul>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="sec sec--alt">
          <div className="container">
            <h2 id="how-to-book">Как купить круиз</h2>
            <ol className="steps-c">
              {STEPS.map((s) => (
                <li key={s.t}>
                  <b>{s.t}</b>
                  {s.d}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="sec">
          <div className="container faq">
            <h2>Ответы на вопросы</h2>
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </Reveal>
    </>
  );
}
