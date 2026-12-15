import Link from "next/link";
import { dateRu } from "@/lib/cruises/format";
import { ALL_CRUISES } from "@/lib/cruises/landings";
import { groupPromotions, isBlackFriday, promotionPalette } from "@/lib/cruises/promotions";
import type { getCatalog } from "@/lib/cruises/server";
import HomeOfferRail from "./HomeOfferRail";

type Campaign = { name: string; until?: string; timing?: string; market: string; href: string };

export default function HomeOffers({ catalog, today, offersToday }: {
  catalog: Awaited<ReturnType<typeof getCatalog>>; today: string; offersToday: string;
}) {
  const query = { fromDay: today, minFree: 1, promotionDate: offersToday, promotionFacets: true, limit: 0 };
  const river = new Set(catalog.search({ ...query, sea: false }).promotionIds);
  const sea = new Set(catalog.search({ ...query, sea: true }).promotionIds);
  const campaigns: Campaign[] = [];
  for (const [name, offers] of groupPromotions(catalog.dict.promotions ?? [])) {
    const active = offers.filter(({ id }) => river.has(id) || sea.has(id));
    if (!active.length) continue;
    const hasRiver = active.some(({ id }) => river.has(id));
    const hasSea = active.some(({ id }) => sea.has(id));
    const ends = new Set(active.map(({ until }) => until));
    const until = ends.size === 1 ? active[0].until : undefined;
    const path = hasRiver && hasSea ? ALL_CRUISES.path : hasSea ? "/morskie-kruizy" : "/kruizy";
    const market = hasRiver && hasSea ? "Речные и морские круизы" : hasSea ? "Морские круизы" : "Речные круизы";
    const ids = active.map(({ id }) => id).sort((a, b) => a - b);
    campaigns.push({
      name, until, timing: ends.size > 1 ? "Срок зависит от рейса" : undefined, market,
      href: `${path}?akciya=${ids.join(",")}`,
    });
  }
  campaigns.sort((a, b) => Number(isBlackFriday(b.name)) - Number(isBlackFriday(a.name)) ||
    (a.until ?? "9999").localeCompare(b.until ?? "9999") || a.name.localeCompare(b.name, "ru"));
  if (!campaigns.length) return null;

  return (
    <section className="home-block home-offers" aria-labelledby="home-offers">
      <h2 id="home-offers">Акции и спецпредложения</h2>
      <HomeOfferRail>
        {campaigns.map(({ name, href, until, timing, market }) => (
          <li className="home-offers__card promotion-tone" key={name} data-palette={promotionPalette(name)}>
            <h3>{name}</h3>
            <p>{market}</p>
            {until ? <time dateTime={until}>До {dateRu(until, false)}</time> : timing && <p>{timing}</p>}
            <Link className="home-offers__link" href={href} aria-label={`Перейти к акции ${name}`}>Перейти</Link>
          </li>
        ))}
      </HomeOfferRail>
    </section>
  );
}
