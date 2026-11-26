import { getCatalog } from "@/lib/cruises/server";

/* HEALTHCHECK образа и мониторинг. Не просто «процесс жив»: сайт без каталога ничего не показывает, поэтому
   проверяем, что каталог читается и в нём есть заезды. Возраст каталога отдаём в ответе (обновлятор должен
   обновлять его раз в несколько часов), но здоровье по нему не рубим: устаревший каталог лучше, чем остановленный сайт. */
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const catalog = await getCatalog();
    if (!catalog.total) return Response.json({ ok: false, error: "каталог пуст" }, { status: 503, headers });
    const ageHours = Math.round((Date.now() - Date.parse(catalog.generated)) / 36e5);
    return Response.json({ ok: true, cruises: catalog.total, generated: catalog.generated, ageHours }, { headers });
  } catch {
    return Response.json({ ok: false, error: "каталог не читается" }, { status: 503, headers });
  }
}
