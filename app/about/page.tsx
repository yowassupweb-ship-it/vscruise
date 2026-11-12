import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";

import { COMPANY, IS_PROD_DEPLOYMENT, OG_COMMON, SITE_URL, DEFAULT_OG_IMAGES } from "@/lib/site";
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
      <p>
        Туристическая фирма «Вокруг света» работает с {COMPANY.since} года. Помимо речных круизов мы предлагаем экскурсионные туры по России и ближнему зарубежью, отдых на море и туры за рубеж — на основном сайте{" "}
        <a href="https://vs-travel.ru">vs-travel.ru</a>.
      </p>
      <h2>Реквизиты</h2>
      <ul>
        <li>{COMPANY.legalName}</li>
        <li>
          Реестр туроператоров: <a href={COMPANY.rtoUrl} rel="noopener nofollow" target="_blank">{COMPANY.rto}</a>
        </li>
        <li>ИНН {COMPANY.inn}</li>
        <li>ОГРН {COMPANY.ogrn}</li>
        <li>Юридический адрес: {COMPANY.legalAddress}</li>
      </ul>
    </article>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"О компании"}]}/></>
  );
}
