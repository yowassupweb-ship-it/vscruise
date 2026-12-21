import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import "@/styles/fonts.css";
import localFont from "next/font/local";
import { preload } from "react-dom";

import "./globals.css";
import "@/styles/ds.css";
import LazyModals from "@/components/LazyModals";
import CookieConsent from "@/components/CookieConsent/CookieConsent";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import { DEFAULT_OG_IMAGE, IS_PROD_DEPLOYMENT, SITE_URL } from "@/lib/site";
import { getIndexPointer } from "@/lib/cruises/server";
import "@/components/Header/header.css";
import "@/components/Footer/footer.css";
import "@/components/ui/rail-arrow.css";
import "@/components/ui/masked-input.css";
import "@/components/NotFound/notfound.css";
import "@/components/Favorites/favorites.css";
import "@/components/CallbackModal/CallbackModal.css";
import "@/components/ShareModal/ShareModal.css";
import "@/components/CookieConsent/CookieConsent.css";
import "@/components/ConsentTextModal/ConsentTextModal.css";
import "@/components/ContactsModal/ContactsModal.css";
import "@/components/Reveal/Reveal.css";
import "@/styles/modals.css";
import "@/styles/cruise-tokens.css";
import "@/components/cruise/base.css";
import "@/components/cruise/disclosure.css";
import "@/components/cruise/home.css";
import "@/components/cruise/search.css";
import "@/components/cruise/catalog.css";
import "@/components/cruise/page.css";
import "@/components/cruise/fleet.css";
import { JsonLd, siteGraph } from "@/lib/schema";

/* glass-blur.css живёт в /public в обход сборщика (Lightning CSS выбрасывает беспрефиксный backdrop-filter, см. сам файл).
   Отдельным <link> в body он блокировал отрисовку и приходил последним из стилей (на медленной сети +0,4 с к первой отрисовке).
   Встраиваем его текст в HTML как есть: сборщик не трогает содержимое <style>. 1 КБ без комментариев. */
const GLASS_CSS = (() => {
  try {
    return readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "public/assets/css/glass-blur.css"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return "";
  }
})();

/* Шрифты — как в корпсайте: Roboto (текст), Roboto Flex 600 (крупные заголовки и цифры),
   Roboto Condensed (бейджи и мелкие подписи), курсив — только когда встретился. */
const robotoFlex = localFont({
  src: "../public/assets/fonts/RobotoFlex-600.woff2",
  weight: "600",
  style: "normal",
  variable: "--font-roboto-flex",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "100%" }],
});

const TITLE = "Речные круизы по России: расписание и цены — Вокруг света";
const DESCRIPTION =
  "Речные круизы на теплоходах по Волге, Каме, Енисею, Лене и другим рекам. Расписание, цены, свободные каюты, бронирование. Туристическая фирма «Вокруг света» с 1995 года.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s — Вокруг света" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  /* Закрыто от индексации, пока владелец не включит SEO_INDEXING_ENABLED (lib/site.ts). */
  robots: IS_PROD_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false, nocache: true },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Вокруг света — круизы",
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/* Каталог пересобирается раз в час, имя файла индекса вшивается в HTML — перерисовываем раз в минуту. */
export const revalidate = 60;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const ls = await getIndexPointer();
  /* Предзагрузка индекса подсказок: crossOrigin обязателен, иначе режимы fetch и preload не совпадут. */
  if (ls.indexUrl) preload(ls.indexUrl, { as: "fetch", crossOrigin: "anonymous" });

  return (
    <html
      lang="ru"
      data-search="flat"
      suppressHydrationWarning
      className={robotoFlex.variable}
    >
      {ls.indexUrl && <meta name="lightspeed" content={ls.indexUrl} />}
      {ls.catalogUrl && <meta name="lightspeed-catalog" content={ls.catalogUrl} />}
      <body>
        {GLASS_CSS ? <style dangerouslySetInnerHTML={{ __html: GLASS_CSS }} /> : <link rel="stylesheet" href={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/assets/css/glass-blur.css`} />}
        <JsonLd data={siteGraph()} />
        <a className="skip-link" href="#main">
          Перейти к содержимому
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <LazyModals />
        <CookieConsent />
      </body>
    </html>
  );
}
