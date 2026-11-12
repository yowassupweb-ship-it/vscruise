import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";

import { GUIDE } from "@/lib/cruises/content";
import { IS_PROD_DEPLOYMENT, OG_COMMON, SITE_URL, DEFAULT_OG_IMAGES } from "@/lib/site";
import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";

const TITLE = "Туристу: как купить круиз, оплата, документы, аннуляция";
const DESCRIPTION = "Как выбрать и купить речной круиз, что входит в стоимость, способы оплаты, документы, аннуляция и что взять с собой.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/guide" },
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { ...OG_COMMON, title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/guide`, images: DEFAULT_OG_IMAGES },
};

export default function GuidePage() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path: "/guide", name: TITLE, description: DESCRIPTION }),
      breadcrumbs([
        { name: "Главная", url: `${SITE_URL}/` },
        { name: "Туристу", url: `${SITE_URL}/guide` },
      ]),
    ],
  };
  return (<>
    <article className="container prose-page">
      <PageBack/>
      <JsonLd data={graph} />
      <h1>Туристу</h1>
      {GUIDE.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
    </article>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"Туристам"}]}/></>
  );
}
