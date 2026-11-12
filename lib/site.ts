/* Единый источник фактов о круизном сайте. Контакты — с действующего
   cruise.vs-travel.ru (ноябрь 2026); реквизиты компании — как в корпсайте. */

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://cruise.vs-travel.ru";
export const MAIN_SITE_URL = "https://vs-travel.ru";
export const POLICY_URL = "https://cruise.vs-travel.ru/assets/docs/policy-cruise.pdf";

export const DEFAULT_OG_IMAGE = "/assets/img/hero3.jpg";
export const DEFAULT_OG_IMAGES = [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }];
export const OG_COMMON = { type: "website", siteName: "Вокруг света — круизы", locale: "ru_RU" } as const;

/* Индексация включается явным решением владельца (как в корпсайте):
   SEO_INDEXING_ENABLED=true на боевом сервере. Деплой сам её не включает. */
export const IS_PROD_DEPLOYMENT = process.env.SEO_INDEXING_ENABLED === "true";

export const COMPANY = {
  legalName: "ООО ТФ «Вокруг света»",
  fullLegalName: "Общество с ограниченной ответственностью Туристическая фирма «Вокруг света»",
  brand: "Вокруг света",
  tagline: "Речные круизы по России и за рубежом: расписание, цены и бронирование",
  since: 1995,
  rto: "РТО № 001037",
  rtoUrl: "https://reestr.russiatourism.ru/",
  legalAddress: "111024, г. Москва, ул. Авиамоторная, д. 12, помещение XIX, комната 17",
  inn: "7708596369",
  ogrn: "1067746489843",
} as const;

export const CONTACTS = {
  address: "г. Москва, ул. Авиамоторная, 12, офис 818",
  addressNote: "м. Авиамоторная, Деловой Дом «Лефортово»",
  email: "cruise@vs-travel.ru",
  phones: [{ label: "+7 (495) 741-49-41", href: "tel:+74957414941", note: "Круизный отдел, Москва" }],
  offices: [
    {
      name: "Москва, Деловой Дом «Лефортово»",
      address: "111024, г. Москва, ул. Авиамоторная, д. 12, офис 818 (8 этаж)",
      metro: "м. Авиамоторная (выход 3 или 1)",
      phones: ["+7 (495) 741-49-41"],
      hours: ["пн–пт 10:00–20:00", "сб 10:00–17:00"],
    },
    {
      name: "Раменское, ТЦ «Юбилейный»",
      address: "140100, МО, г. Раменское, ул. Советская, д. 14, офис 403 (4 этаж)",
      metro: "",
      phones: ["+7 (496) 461-67-67", "+7 (496) 461-67-77", "+7 (496) 461-02-84"],
      hours: ["пн–пт 09:00–19:00", "сб 10:00–17:00"],
    },
  ],
} as const;

/* Разделы хедера — посадочные на чистых адресах (lib/cruises/landings.ts). */
export const NAV = [
  { label: "Речные круизы", href: "/kruizy" },
  { label: "Морские круизы", href: "/morskie-kruizy" },
  { label: "По Волге", href: "/kruizy/volga" },
  { label: "Из Москвы", href: "/kruizy/iz-moskvy" },
  { label: "Теплоходы", href: "/teplohody" },
] as const;

export const MENU_LINKS = [
  { label: "Туристу", href: "/guide" },
  { label: "О нас", href: "/about" },
  { label: "Контакты", href: "/contacts" },
  { label: "Избранное", href: "/izbrannoe" },
] as const;

export const MAX_CHAT_URL = "#";
