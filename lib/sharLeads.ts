/* Передача заявок в Шар (приложение «Заявки с сайта»).

   Настройка — окружение сервера (/etc/site-cruise.env):
     SHAR_LEADS_URL — адрес приёма, https://vokrug-sveta.shar-os.ru/api/integrations/leads
     SHAR_API_KEY   — SHAR_INTEGRATION_API_KEY сервера Шара
   Шар узнаёт заявку по id и повторную карточку не создаёт, поэтому неушедшее
   можно безопасно досылать.

   Шар принимает kind только из своего справочника (callback, question,
   custom, review), поэтому заявку на круиз отправляем как callback
   («Заявка»), а детали круиза кладём в разрешённые поля карточки: куда,
   размер группы и комментарий. Сайт передаём как «cruise» — он есть в
   справочнике источников Шара. */

import type { Lead } from "@/lib/leads";

export type SharResult = { ok: true } | { ok: false; error: string; notConfigured?: boolean };

/* Шар сохраняет только свои поля; остальное отбрасывает. */
function sharFields(lead: Lead): Record<string, string> {
  const f = lead.fields;
  const out: Record<string, string> = {};
  const put = (key: string, value: string | undefined) => {
    if (value) out[key] = value;
  };

  put("name", f.name);
  put("phone", f.phone);
  put("email", f.email);
  put("date", f.date);
  put("where", f.cruise || f.where);
  put("question", f.question);
  put("contact", f.contact);

  if (f.count) {
    put("count", f.count);
  } else {
    const people = [
      f.adults ? `${f.adults} взр.` : "",
      f.children && f.children !== "0" ? `${f.children} дет.` : "",
    ].filter(Boolean);
    put("count", people.join(", "));
  }

  const extra: string[] = [];
  const cabin = [f.cabin, f.cabinNumber ? `№${f.cabinNumber}` : ""].filter(Boolean).join(", ");
  if (cabin) extra.push(`Каюта: ${cabin}`);
  if (f.deck) extra.push(`Палуба: ${f.deck}`);
  if (f.cruiseId) extra.push(`ID круиза: ${f.cruiseId}`);
  put("comment", [f.comment, ...extra].filter(Boolean).join("\n"));

  return out;
}

export async function sendLeadToShar(lead: Lead): Promise<SharResult> {
  const url = (process.env.SHAR_LEADS_URL || "").trim();
  const key = (process.env.SHAR_API_KEY || "").trim();
  if (!url || !key) return { ok: false, error: "Не заданы SHAR_LEADS_URL и SHAR_API_KEY", notConfigured: true };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shar-Api-Key": key },
      body: JSON.stringify({
        id: lead.id,
        kind: lead.kind === "cruise" ? "callback" : lead.kind,
        site: "cruise",
        source: lead.source,
        page: lead.page,
        fields: sharFields(lead),
        createdAt: lead.createdAt,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Шар ответил ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e).slice(0, 300) };
  }
}
