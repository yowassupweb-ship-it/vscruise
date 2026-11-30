import PageBack from "@/components/cruise/PageBack";
import AboutIntro from "@/components/About/AboutIntro";
import AboutInsurer from "@/components/About/AboutInsurer";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";

import { COMPANY, IS_PROD_DEPLOYMENT, OG_COMMON, POLICY_URL, SITE_URL, DEFAULT_OG_IMAGES } from "@/lib/site";
import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";

const TITLE = "О нас: туристическая фирма «Вокруг света»";
const DESCRIPTION = "Туристическая фирма «Вокруг света» с 1995 года: речные круизы, экскурсионные туры, реквизиты и реестровые данные.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { ...OG_COMMON, title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/about`, images: DEFAULT_OG_IMAGES },
};

export default function AboutPage() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path: "/about", name: TITLE, description: DESCRIPTION, type: "AboutPage" }),
      breadcrumbs([
        { name: "Главная", url: `${SITE_URL}/` },
        { name: "О нас", url: `${SITE_URL}/about` },
      ]),
    ],
  };
  return (<>
    <article className="container prose-page">
      <PageBack/>
      <JsonLd data={graph} />
      <h1>О нас</h1>
      <AboutIntro />
      <h2>Реквизиты</h2>
      <ul>
        <li>{COMPANY.fullLegalName}</li>
        <li>
          «Вокруг света» в реестре туроператоров: <a href={COMPANY.rtoUrl} rel="noopener noreferrer" target="_blank">{COMPANY.rto}</a>
        </li>
        <li>
          «Вокруг света» в реестре турагентств: <a href={COMPANY.rtoUrl} rel="noopener noreferrer" target="_blank">{COMPANY.rta}</a>
        </li>
        <li>ИНН {COMPANY.inn}</li>
        <li>ОГРН {COMPANY.ogrn}</li>
        <li>КПП {COMPANY.kpp}</li>
        <li>Юридический адрес: {COMPANY.legalAddress}</li>
      </ul>
      <p><a href={POLICY_URL} target="_blank" rel="noopener noreferrer">Политика конфиденциальности</a></p>
      <AboutInsurer headingLevel={2} />
    </article>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"О нас"}]}/></>
  );
}
