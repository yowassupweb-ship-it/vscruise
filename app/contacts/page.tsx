import PageBack from "@/components/cruise/PageBack";
import OfficeContacts from "@/components/Contacts/OfficeContacts";
import PageTrail from "@/components/cruise/PageTrail";
import type { Metadata } from "next";

import { CONTACTS, COMPANY, SITE_URL } from "@/lib/site";
import { pageMetadata } from "@/lib/cruises/seo";
import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";

const TITLE = "Контакты круизного отдела";
const DESCRIPTION = "Телефоны, адреса и часы работы офисов «Вокруг света» в Москве и Раменском. Подбор и бронирование круизов.";

export const metadata: Metadata = pageMetadata({ path: "/contacts", title: TITLE, description: DESCRIPTION });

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
    <div className="container prose-page contacts-page">
      <PageBack/>
      <JsonLd data={graph} />
      <h1>Контакты</h1>
      <p>
        Телефон круизного отдела: <a href={CONTACTS.phones[0].href}>{CONTACTS.phones[0].label}</a>
      </p>
      <OfficeContacts />
      <p style={{ color: "var(--muted)" }}>
        {COMPANY.legalName}, {COMPANY.rto}, ИНН {COMPANY.inn}, ОГРН {COMPANY.ogrn}. Юридический адрес: {COMPANY.legalAddress}.
      </p>
    </div>
  <PageTrail items={[{label:"Главная",href:"/"},{label:"Контакты"}]}/></>
  );
}
