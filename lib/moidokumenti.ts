/* Передача заявок с круизного сайта в CRM «МоиДокументы-Туризм» (API v1.7).

   Заявка уходит методом add-lead: это ровно «лид с сайта» — имя, телефон,
   почта, источник и произвольный набор полей (круиз, каюта, даты, пожелания).
   Метод НЕ оформляет тур и НЕ формирует пакет документов, поэтому для него
   не нужна электронная подпись. create-tour и выпуск документов сознательно
   не вызываем.

   Настройка — окружение сервера (/etc/site-cruise.env):
     MOIDOKUMENTI_API_URL  — корень аккаунта, https://<account>.moidokumenti.ru
     MOIDOKUMENTI_API_KEY  — ключ доступа к API
     MOIDOKUMENTI_SOURCE   — необязательное название источника лида
   Без адреса и ключа заявки не теряются: они уже лежат в leads.jsonl и в
   статусах, а отправка повторится при следующей заявке. */

import type { Lead } from "@/lib/leads";

export type MoidokResult = { ok: true } | { ok: false; error: string; notConfigured?: boolean };

function normalizeUrl(raw: string): string {
  let url = raw.trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, "").replace(/\/api(?:\/[a-z0-9-]+)?$/i, "");
}

function config() {
  const url = normalizeUrl(process.env.MOIDOKUMENTI_API_URL || "");
  const key = (process.env.MOIDOKUMENTI_API_KEY || "").trim();
  const source = (process.env.MOIDOKUMENTI_SOURCE || "Круизный сайт «Вокруг света»").trim();
  return { url, key, source, configured: Boolean(url && key) };
}

const KIND_LABEL: Record<Lead["kind"], string> = {
  callback: "Заявка",
  question: "Вопрос",
  custom: "Подбор маршрута",
  cruise: "Заявка на круиз",
};

/* Поля лида в CRM: всё, что выбрал и написал человек. Названия — как в
   старой заявке круизного сайта, чтобы менеджеры видели привычную картину. */
function leadFields(lead: Lead): Array<{ name: string; values: string[] }> {
  const f = lead.fields;
  const rows: Array<[string, string | undefined | null]> = [
    ["Тип заявки", KIND_LABEL[lead.kind]],
    ["Источник", lead.source],
    ["Страница", lead.page],
    ["Круиз", f.cruise],
    ["ID круиза", f.cruiseId],
    ["Каюта", f.cabinNumber || f.cabin],
    ["Палуба", f.deck],
    ["Взрослых", f.adults],
    ["Детей", f.children],
    ["Желаемая дата", f.date],
    ["Число туристов", f.count],
    ["Куда", f.where],
    ["Вопрос", f.question],
    ["Как связаться", f.contact],
    ["Комментарий", f.comment],
    ["Номер заявки на сайте", lead.id],
  ];
  return rows
    .filter((r): r is [string, string] => Boolean(r[1]))
    .map(([name, value]) => ({ name, values: [value] }));
}

type ApiResponse = { result?: string; error?: unknown; message?: string; data?: unknown };

async function call(base: string, key: string, method: string, params: Record<string, unknown>): Promise<ApiResponse> {
  const res = await fetch(`${base}/api/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ params: JSON.stringify(params), key }).toString(),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: ApiResponse | null = null;
  try {
    data = JSON.parse(text) as ApiResponse;
  } catch {
    throw new Error(`МоиДокументы ответили не JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`МоиДокументы ответили ${res.status}: ${text.slice(0, 200)}`);
  if (data.result && data.result !== "success") {
    const detail = typeof data.error === "string" ? data.error : data.message || data.result;
    throw new Error(`МоиДокументы: ${String(detail).slice(0, 300)}`);
  }
  if (data.error) throw new Error(`МоиДокументы: ${String(data.error).slice(0, 300)}`);
  return data;
}

export async function sendLeadToMoidok(lead: Lead): Promise<MoidokResult> {
  const cfg = config();
  if (!cfg.configured) {
    return { ok: false, error: "Не заданы MOIDOKUMENTI_API_URL и MOIDOKUMENTI_API_KEY", notConfigured: true };
  }

  const params: Record<string, unknown> = {
    source: cfg.source,
    fields: leadFields(lead),
  };
  if (lead.fields.name) params.name = lead.fields.name;
  if (lead.fields.phone) params.phone = lead.fields.phone;
  if (lead.fields.email) params.email = lead.fields.email;

  try {
    await call(cfg.url, cfg.key, "add-lead", params);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e).slice(0, 300) };
  }
}

/* Проверка связи без создания заявки — для ручной проверки настроек. */
export async function testMoidok(): Promise<MoidokResult> {
  const cfg = config();
  if (!cfg.configured) {
    return { ok: false, error: "Не заданы MOIDOKUMENTI_API_URL и MOIDOKUMENTI_API_KEY", notConfigured: true };
  }
  try {
    await call(cfg.url, cfg.key, "get-manager-list", { offset: 0, count: 1, fields: ["id", "name"] });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e).slice(0, 300) };
  }
}
