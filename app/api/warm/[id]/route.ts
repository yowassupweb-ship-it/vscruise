import { fetchCruiseDetails } from "@/lib/cruises/api";
import { getCatalog } from "@/lib/cruises/server";

/* Прогрев кэша страницы круиза. Подробности (программа, каюты, судно) берутся из Infoflot, это 1–8 секунд на первом
   заходе и 0,2 с из кэша. Карточка выдачи зовёт этот адрес, когда на неё навели курсор или коснулись, и к клику
   данные уже лежат в кэше. Ничего не возвращает, на неизвестный id отвечает 404.
   Адрес открыт всем, а за ним запросы к Infoflot (ключ с лимитом), поэтому: не больше MAX_PARALLEL прогревов
   одновременно, лишние пропускаем (страница откроется и без прогрева), и тот же id в работе второй раз не греем. */
const MAX_PARALLEL = 4;
const running = new Set<number>();

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const item = (await getCatalog()).get(id);
  if (!item) return new Response(null, { status: 404 });
  const headers = { "Cache-Control": "no-store" };
  if (running.has(id) || running.size >= MAX_PARALLEL) return new Response(null, { status: 204, headers });
  running.add(id);
  try {
    await fetchCruiseDetails(id, item.ship?.id);
  } finally {
    running.delete(id);
  }
  return new Response(null, { status: 204, headers });
}
