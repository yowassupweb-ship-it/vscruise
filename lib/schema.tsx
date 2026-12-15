import { COMPANY, CONTACTS, SITE_URL } from "@/lib/site";

/* Схема-разметка (schema.org, JSON-LD) — как в корпсайте: один граф со стабильными @id,
   организация и сайт описаны один раз (layout), страницы ссылаются на них по @id.
   Только то, что есть на странице; отзывы не размечаем. Цена — только в рублях. */

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

const ref = (id: string) => ({ "@id": id });

/* «<» экранируется, чтобы текст из данных не закрыл тег и не внедрил разметку. */
const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

function organizationNode() {
  return {
    "@type": ["TravelAgency", "Organization"],
    "@id": ORG_ID,
    name: COMPANY.brand,
    legalName: COMPANY.legalName,
    url: SITE_URL,
    description: COMPANY.tagline,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/assets/img/logo-big.png` },
    image: `${SITE_URL}/assets/img/logo-big.png`,
    foundingDate: String(COMPANY.since),
    taxID: COMPANY.inn,
    identifier: [
      { "@type": "PropertyValue", propertyID: "ОГРН", value: COMPANY.ogrn },
      { "@type": "PropertyValue", propertyID: "РТО", value: COMPANY.rto.replace(/\D/g, "") },
    ],
    email: CONTACTS.email,
    telephone: CONTACTS.phones[0].href.replace("tel:", ""),
    address: { "@type": "PostalAddress", addressCountry: "RU", addressLocality: "Москва", streetAddress: "ул. Авиамоторная, 12, офис 818" },
    contactPoint: CONTACTS.phones.map((p) => ({
      "@type": "ContactPoint",
      telephone: p.href.replace("tel:", ""),
      contactType: "sales",
      areaServed: "RU",
      availableLanguage: "ru",
    })),
    areaServed: { "@type": "Country", name: "Россия" },
  };
}

/* Поисковая строка открывает поиск по маршруту в каталоге. */
function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: `${COMPANY.brand} — круизы`,
    inLanguage: "ru-RU",
    publisher: ref(ORG_ID),
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/kruizy?marshrut={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export const siteGraph = () => ({ "@context": "https://schema.org", "@graph": [organizationNode(), websiteNode()] });

export function breadcrumbs(items: { name: string; url: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

type Page = { path: string; name: string; description?: string; type?: string };

export function webPageNode({ path, name, description, type = "WebPage" }: Page) {
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  return {
    "@type": type,
    "@id": `${url}#webpage`,
    url: path === "/" ? `${SITE_URL}/` : url,
    name,
    ...(description ? { description } : {}),
    inLanguage: "ru-RU",
    isPartOf: ref(WEBSITE_ID),
    about: ref(ORG_ID),
  };
}

export function faqNode(items: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } })),
  };
}

/* Список заездов посадочной: первая страница выдачи. */
export function itemListNode(items: { url: string; name: string }[], offset = 0) {
  return {
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: offset + i + 1, url: it.url, name: it.name })),
  };
}

type CruiseSchema = {
  id: number;
  name: string;
  description: string;
  start: string;
  end: string;
  price: number;
  free: number;
  image?: string;
  ship?: string;
  stops: string[];
};

/* Заезд: TouristTrip + Product с предложением. Наличие — по свободным каютам (данные API, не выдумка). */
export function cruiseNode(c: CruiseSchema) {
  const url = `${SITE_URL}/kruiz/${c.id}`;
  return {
    "@type": ["Product", "TouristTrip"],
    "@id": `${url}#trip`,
    name: c.name,
    description: c.description,
    url,
    inLanguage: "ru-RU",
    ...(c.image ? { image: [c.image] } : {}),
    provider: ref(ORG_ID),
    brand: ref(ORG_ID),
    ...(c.stops.length
      ? { itinerary: { "@type": "ItemList", numberOfItems: c.stops.length, itemListElement: c.stops.map((s, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "City", name: s } })) } }
      : {}),
    additionalProperty: [
      { "@type": "PropertyValue", name: "Отправление", value: c.start },
      { "@type": "PropertyValue", name: "Возвращение", value: c.end },
      ...(c.ship ? [{ "@type": "PropertyValue", name: "Теплоход", value: c.ship }] : []),
    ],
    ...(c.price > 0 && { offers: {
      "@type": "Offer",
      url,
      price: c.price,
      priceCurrency: "RUB",
      availability: c.free > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      seller: ref(ORG_ID),
    } }),
  };
}
