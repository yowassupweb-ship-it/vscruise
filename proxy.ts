import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/* Версия сайта на подпути (/lavoyage): абсолютные ссылки на public-файлы
   (/assets/fonts, /assets/docs, ...) из CSS и метаданных ведут в корень.
   Перенаправляем их внутрь basePath. Для основной версии (без basePath) — no-op. */
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function proxy(request: NextRequest) {
  if (!base) return NextResponse.next();
  const { pathname } = request.nextUrl;
  /* /assets/data/ — не public-файлы, а route handler каталога: он уже живёт под basePath,
     и повторный rewrite в /lavoyage/assets/data превращает его в 404. */
  if (pathname.startsWith("/assets/") && !pathname.startsWith("/assets/data/")) {
    const url = request.nextUrl.clone();
    url.pathname = `${base}${pathname}`;
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}
