/* Передача заявок с круизного сайта в CRM «МоиДокументы-Туризм» (API v1.7)
   ТАК ЖЕ, как это делал старый круизный сайт cruise.vs-travel.ru:

   1. add-tourist-temp — создаём потенциального туриста (имя, телефон, почта,
      тег «заявка с круиза»);
   2. create-preorder — создаём обращение с тем же текстом в комментарии:
      Страница / Тур / Имя / Телефон / Email / Взрослых / Каюта / Пожелания.

   Тур и документы НЕ оформляются, create-tour не вызывается — электронная
   подпись не нужна.

   Настройка — окружение сервера (/etc/site-cruise.env):
     MOIDOKUMENTI_API_URL  — корень аккаунта, https://vs-travel.moidokumenti.ru
     MOIDOKUMENTI_API_KEY  — ключ доступа к API
     MOIDOKUMENTI_SOURCE   — необязательное название источника
     MOIDOKUMENTI_TAGS     — тег потенциального туриста (по умолчанию «заявка с круиза»)
     MOIDOKUMENTI_ADVERT_ID — рекламный источник (по умолчанию 4, «Интернет-реклама»)
     MOIDOKUMENTI_STAGE_ID — этап обращения (по умолчанию 1, «Новое обращение»)
     MOIDOKUMENTI_MANAGER_ID / MOIDOKUMENTI_OFFICE_ID — если нужно назначить
       ответственного менеджера и офис (иначе CRM распределит сама). */

import type { Lead } from "@/lib/leads";

export type MoidokResult =
  | { ok: true; touristId?: string }
  | { ok: false; error: string; notConfigured?: boolean; touristId?: string };

function normalizeUrl(raw: string): string {
  let url = raw.trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, "").replace(/\/api(?:\/[a-z0-9-]+)?$/i, "");
}

function numEnv(name: string, fallback: number | null): number | null {
  const raw = (process.env[name] || "").trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function config() {
  const url = normalizeUrl(process.env.MOIDOKUMENTI_API_URL || "");
  const key = (process.env.MOIDOKUMENTI_API_KEY || "").trim();
  const source = (process.env.MOIDOKUMENTI_SOURCE || "Круизный сайт «Вокруг света»").trim();
  const tags = (process.env.MOIDOKUMENTI_TAGS ?? "заявка с круиза").trim();
  const advertId = numEnv("MOIDOKUMENTI_ADVERT_ID", 4);
  const stageId = numEnv("MOIDOKUMENTI_STAGE_ID", 1);
  const managerId = numEnv("MOIDOKUMENTI_MANAGER_ID", null);
  const officeId = numEnv("MOIDOKUMENTI_OFFICE_ID", null);
  return { url, key, source, tags, advertId, stageId, managerId, officeId, configured: Boolean(url && key) };
}

const KIND_LABEL: Record<Lead["kind"], string> = {
  callback: "Заявка",
  question: "Вопрос",
  custom: "Подбор маршрута",
  cruise: "Заявка на круиз",
};

function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://cruise.shar-os.ru").replace(/\/+$/, "");
}

/* Текст обращения — тот же, что был у старого сайта. Дополнительные поля
   нового сайта (дети, номер каюты, палуба, вопрос) добавляем отдельными
   строками, чтобы менеджер ничего не потерял. */
function preorderComment(lead: Lead, sourceFallback: string): string {
  const f = lead.fields;
  const lines: string[] = [];
  if (lead.page) {
    const page = /^https?:\/\//i.test(lead.page) ? lead.page : `${siteBase()}${lead.page.startsWith("/") ? "" : "/"}${lead.page}`;
    lines.push(`Страница: ${page}`);
  }
  if (f.cruiseId) lines.push(`Тур: ${f.cruiseId}`);
  if (f.name) lines.push(`Имя: ${f.name}`);
  if (f.phone) lines.push(`Телефон: ${f.phone}`);
  if (f.email) lines.push(`Email: ${f.email}`);
  const adults = f.adults || f.count;
  if (adults) lines.push(`Взрослых: ${adults}`);
  if (f.children && f.children !== "0") lines.push(`Детей: ${f.children}`);
  if (f.cruise) lines.push(`Круиз: ${f.cruise}`);
  if (f.where) lines.push(`Куда: ${f.where}`);
  if (f.date) lines.push(`Желаемая дата: ${f.date}`);
  if (f.question) lines.push(`Вопрос: ${f.question}`);
  if (f.contact) lines.push(`Как связаться: ${f.contact}`);
  const cabin = [f.cabin, f.cabinNumber ? `№${f.cabinNumber}` : ""].filter(Boolean).join(", ");
  if (cabin) lines.push(`Каюта: ${cabin}`);
  if (f.deck) lines.push(`Палуба: ${f.deck}`);
  if (f.comment) lines.push(`Пожелания: ${f.comment}`);
  if (lead.kind !== "cruise") lines.push(`Тип заявки: ${KIND_LABEL[lead.kind]}`);
  const form = lead.source || sourceFallback;
  if (form) lines.push(`Форма: ${form}`);
  lines.push(`Номер заявки на сайте: ${lead.id}`);
  return lines.join("\r\n");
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

function extractId(data: unknown): string | null {
  if (typeof data === "number" || typeof data === "string") {
    const s = String(data).trim();
    return s && s !== "0" ? s : null;
  }
  if (Array.isArray(data)) return data.length ? extractId(data[0]) : null;
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    for (const k of ["tourist_temp_id", "tourist_id", "preorder_id", "id", "lead_id"]) {
      if (k in o) {
        const id = extractId(o[k]);
        if (id) return id;
      }
    }
  }
  return null;
}

export async function sendLeadToMoidok(lead: Lead, prev?: { touristId?: string | null }): Promise<MoidokResult> {
  const cfg = config();
  if (!cfg.configured) {
    return { ok: false, error: "Не заданы MOIDOKUMENTI_API_URL и MOIDOKUMENTI_API_KEY", notConfigured: true };
  }

  let touristId = prev?.touristId || null;
  try {
    if (!touristId) {
      const touristParams: Record<string, unknown> = {};
      if (lead.fields.name) touristParams.name = lead.fields.name;
      if (lead.fields.phone) touristParams.tel = lead.fields.phone;
      if (lead.fields.email) touristParams.email = lead.fields.email;
      if (cfg.tags) touristParams.tags = cfg.tags;
      if (cfg.managerId !== null) touristParams.manager_id = cfg.managerId;
      if (cfg.officeId !== null) touristParams.office_id = cfg.officeId;

      const tourist = await call(cfg.url, cfg.key, "add-tourist-temp", touristParams);
      /* Реальный API отвечает {"result":"success","tourist_temp_id":"116"} —
         id лежит в корне, а не в data. Проверяем оба места. */
      touristId = extractId(tourist.data) || extractId(tourist);
      if (!touristId) throw new Error("МоиДокументы не вернули id потенциального туриста");
    }

    const preorderParams: Record<string, unknown> = {
      tourist_type: "tourist_temp",
      tourist_id: Number(touristId),
      comment: preorderComment(lead, cfg.source),
      stage_id: cfg.stageId,
    };
    if (cfg.advertId !== null) preorderParams.advert_id = cfg.advertId;
    if (cfg.managerId !== null) preorderParams.preorder_manager_id = cfg.managerId;
    if (cfg.officeId !== null) preorderParams.office_id = cfg.officeId;

    await call(cfg.url, cfg.key, "create-preorder", preorderParams);
    return { ok: true, touristId };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e).slice(0, 300), touristId: touristId || undefined };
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
