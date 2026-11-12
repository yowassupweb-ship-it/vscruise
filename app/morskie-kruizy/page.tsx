import type { Metadata } from "next";

import CatalogPage, { catalogMetadata } from "@/components/cruise/CatalogPage";
import SeaCruiseRequest from "@/components/cruise/SeaCruiseRequest";
import { SEA } from "@/lib/cruises/landings";
import type { Params } from "@/lib/cruises/filters";

/* Морские круизы: тот же каталог lightspeed с пресетом «море» (данные Infoflot, type=sea).
   Под каталогом остаётся форма подбора по запросу: рейсов немного, а направлений много. */

type Props = { searchParams: Promise<Params> };

export const generateMetadata = ({ searchParams }: Props): Promise<Metadata> => catalogMetadata(SEA, searchParams);

export default function SeaCruisesPage({ searchParams }: Props) {
  return (
    <>
      <CatalogPage landing={SEA} searchParams={searchParams} />
      <div className="container sea-layout" id="podbor">
        <section className="sea-intro" aria-labelledby="sea-brief">
          <p className="sea-intro__eyebrow">Подбор по запросу</p>
          <h2 id="sea-brief">Не нашли нужный рейс?</h2>
          <p>Расскажите, куда и когда хотите отправиться: подберём морской круиз вручную. Можно указать только то, с чем уже определились.</p>
        </section>
        <SeaCruiseRequest />
      </div>
    </>
  );
}
