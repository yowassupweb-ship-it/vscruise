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
  rtoUrl: "https://ev.economy.gov.ru/lk_exp/registry/to/85ecc2a9-3780-418e-aebe-251ba22d29dc",
  rta: "РТА 0008054",
  legalAddress: "111024, г. Москва, ул. Авиамоторная, д. 12, помещение XIX, комната 17",
  inn: "7708596369",
  ogrn: "1067746489843",
  kpp: "772201001",
  insurer: {
    name: "ООО СК «Согласие»",
    ogrn: "1027700032700",
    address: "129110, г. Москва, ул. Гиляровского, д. 42",
    site: "www.soglasie.ru",
    url: "https://www.soglasie.ru/",
  },
  edo: {
    provider: "Контур Диадок",
    id: "2BM-504004402872-20181113053435047869600000000",
  },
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
      mapImage: "/assets/maps/moscow-office.png",
      mapUrl: "https://yandex.ru/maps/org/vokrug_sveta/1258823506/",
      metro: "м. Авиамоторная (выход 3 или 1)",
      phones: ["+7 (495) 741-49-41", "+7 (495) 419-17-09"],
      phoneNotes: ["Для туристов", "Для турагентств и юрлиц"],
      hours: ["пн–пт 10:00–19:00", "сб 10:00–17:00", "вс — выходной"],
      accessNote: "В Деловом Доме «Лефортово» действует пропускная система. Для прохода необходимо иметь при себе паспорт или документ, удостоверяющий личность.",
    },
    {
      name: "Раменское, ТЦ «Юбилейный»",
      address: "140100, МО, г. Раменское, ул. Советская, д. 14, офис 403 (4 этаж)",
      mapImage: "/assets/maps/ramenskoye-office.png",
      mapUrl: "https://yandex.ru/maps/org/vokrug_sveta/1341668002/",
      metro: "",
      phones: ["+7 (496) 461-67-77", "+7 (916) 001-67-77"],
      phoneNotes: [],
      hours: ["пн–пт 10:00–19:00", "сб 10:00–17:00", "вс — выходной"],
      accessNote: "",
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
  { label: "Ответы на вопросы", href: "/#faq" },
  { label: "О нас", href: "/about" },
  { label: "Контакты", href: "/contacts" },
  { label: "Избранное", href: "/izbrannoe" },
] as const;

export const MAX_CHAT_URL = "#";
