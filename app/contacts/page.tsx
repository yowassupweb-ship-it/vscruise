import PageBack from "@/components/cruise/PageBack";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";

import { CONTACTS, COMPANY, IS_PROD_DEPLOYMENT, OG_COMMON, SITE_URL, DEFAULT_OG_IMAGES } from "@/lib/site";
import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";

const TITLE = "Контакты круизного отдела";
const DESCRIPTION = "Телефоны, адреса и часы работы офисов «Вокруг света» в Москве и Раменском. Подбор и бронирование круизов.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/contacts" },
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { ...OG_COMMON, title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/contacts`, images: DEFAULT_OG_IMAGES },
};

export default function ContactsPage() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      webPageNode({ path: "/contacts", name: TITLE, description: DESCRIPTION, type: "ContactPage" }),
      breadcrumbs([
        { name: "Главная", url: `${SITE_URL}/` },
        { name: "Контакты", url: `${SITE_URL}/contacts` },
      ]),
    ],
  };
  return (<>
    <div className="container prose-page">
      <PageBack/>
      <JsonLd data={graph} />
      <h1>Контакты</h1>
      <p>
        Телефон круизного отдела: <a href={CONTACTS.phones[0].href}>{CONTACTS.phones[0].label}</a>
        <br />
        Почта: <a href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a>
      </p>
      {CONTACTS.offices.map((o) => (
        <section key={o.name} className="office">
          <h2>{o.name}</h2>
          <p>
            {o.address}
            {o.metro ? <><br />{o.metro}</> : null}
          </p>
          <p>
            {o.phones.map((p) => (
              <span key={p}>
                <a href={`tel:${p.replace(/[^+\d]/g, "")}`}>{p}</a>
                <br />
              </span>
            ))}
          </p>
          <p>{o.hours.join(" · ")}</p>
          <a className="btn btn-outline btn-sm" href={`https://yandex.ru/maps/?text=${encodeURIComponent(o.address)}`} target="_blank" rel="noopener noreferrer">
            Смотреть на карте
          </a>
        </section>
      ))}
      <p style={{ color: "var(--muted)" }}>
        {COMPANY.legalName}, {COMPANY.rto}, ИНН {COMPANY.inn}, ОГРН {COMPANY.ogrn}. Юридический адрес: {COMPANY.legalAddress}.
      </p>
    </div>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"Контакты"}]}/></>
  );
}
