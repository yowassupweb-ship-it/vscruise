import Link from "next/link";
import CruiseInfoPage from "@/components/cruise/CruiseInfoPage";
import { allLandings } from "@/lib/cruises/landings";
import { landingBase, landingEditorial, landingIndexable, pageMetadata } from "@/lib/cruises/seo";
import { getDict } from "@/lib/cruises/server";
import { plural } from "@/lib/cruises/format";

const page = {
  path: "/napravleniya",
  title: "Направления круизов",
  description: "Выберите речной или морской круиз по направлению, городу отправления и длительности. Расписание заездов и цены турфирмы «Вокруг света».",
};
export const metadata = pageMetadata(page);

const groups = [
  { kind: "city", sea: false, title: "Города отправления речных круизов" },
  { kind: "river", sea: false, title: "Реки, озёра и каналы" },
  { kind: "river", sea: true, title: "Морские направления" },
  { kind: "city", sea: true, title: "Порты отправления морских круизов" },
  { kind: "static", sea: false, title: "Подборки круизов" },
] as const;

export default async function DirectionsPage() {
  const [dict, editorial] = await Promise.all([getDict(), landingEditorial()]);
  const candidates = allLandings(dict).filter(({ kind }) => kind !== "all");
  const landings = (await Promise.all(candidates.map(async (landing) => ({
    landing, count: (await landingBase(landing)).count,
  })))).filter(({ landing, count }) => landingIndexable(landing, count, editorial))
    .sort((a, b) => b.count - a.count || a.landing.label.localeCompare(b.landing.label, "ru"));
  return (
    <CruiseInfoPage {...page} type="CollectionPage">
      <p>Выберите реку, город отправления или продолжительность путешествия. Также можно открыть <Link href="/kruizy">все речные круизы</Link> или <Link href="/morskie-kruizy">каталог морских круизов</Link>.</p>
      {groups.map(({ kind, sea, title }) => {
        const items = landings.filter(({ landing }) => landing.kind === kind && (landing.preset.sea === true) === sea);
        if (!items.length) return null;
        return (
          <section key={title} className="cat-links">
            <h2>{title}</h2>
            <ul>{items.map(({ landing, count }) => (
              <li key={landing.path}><Link href={landing.path}>{landing.label} · {count} {plural(count, "заезд", "заезда", "заездов")}</Link></li>
            ))}</ul>
          </section>
        );
      })}
    </CruiseInfoPage>
  );
}
