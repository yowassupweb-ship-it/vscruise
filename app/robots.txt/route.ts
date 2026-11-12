import { IS_PROD_DEPLOYMENT, SITE_URL } from "@/lib/site";

/* robots.txt обработчиком, а не app/robots.ts: штатный MetadataRoute не умеет Clean-param (нужен Яндексу).
   Тестовые серверы закрыты полностью; sitemap только на проде. Фильтры выдачи в query — уточнения
   внутри посадочной (canonical у них чистый), поэтому Яндекс их не обходит. page в Clean-param НЕ входит:
   страницы выдачи ведут на заезды дальше первой. */
const FILTER_PARAMS = ["ot", "do", "dn_ot", "dn_do", "cena_do", "gorod", "reka", "teplohod", "port", "sort", "q"];

export const dynamic = "force-dynamic";

export function GET() {
  const body = IS_PROD_DEPLOYMENT
    ? [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        "Disallow: /izbrannoe",
        `Clean-param: ${FILTER_PARAMS.join("&")}`,
        "",
        `Sitemap: ${SITE_URL}/sitemap.xml`,
        "",
      ].join("\n")
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
