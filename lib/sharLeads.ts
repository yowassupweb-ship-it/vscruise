/* Передача заявок в Шар (приложение «Заявки с сайта»).

   Настройка — окружение сервера (/etc/site-cruise.env):
     SHAR_LEADS_URL — адрес приёма, https://vokrug-sveta.shar-os.ru/api/integrations/leads
     SHAR_API_KEY   — SHAR_INTEGRATION_API_KEY сервера Шара
   Шар узнаёт заявку по id и повторную карточку не создаёт, поэтому неушедшее
   можно безопасно досылать. */

import type { Lead } from "@/lib/leads";

export type SharResult = { ok: true } | { ok: false; error: string; notConfigured?: boolean };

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
        kind: lead.kind,
        site: "cruise",
        source: lead.source,
        page: lead.page,
        fields: lead.fields,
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
