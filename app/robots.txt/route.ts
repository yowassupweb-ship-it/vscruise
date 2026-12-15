import { IS_PROD_DEPLOYMENT, SITE_URL } from "@/lib/site";
import { CATALOG_QUERY_PARAMS } from "@/lib/cruises/filters";

/* robots.txt обработчиком, а не app/robots.ts: штатный MetadataRoute не умеет Clean-param (нужен Яндексу).
   Тестовые серверы закрыты полностью; sitemap только на проде. Фильтры выдачи в query — уточнения
   внутри посадочной (canonical у них чистый), поэтому Яндекс их не обходит. page в Clean-param НЕ входит:
   страницы выдачи ведут на заезды дальше первой. */
export const dynamic = "force-dynamic";

export function GET() {
  const body = IS_PROD_DEPLOYMENT
    ? [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        ...["/kruizy", "/morskie-kruizy", "/teplohod/"].map((prefix) => `Clean-param: ${CATALOG_QUERY_PARAMS.join("&")} ${prefix}`),
        "",
        `Sitemap: ${SITE_URL}/sitemap.xml`,
        "",
      ].join("\n")
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
