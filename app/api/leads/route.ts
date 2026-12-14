import { after } from "next/server";

import { deliverLead, retryPending } from "@/lib/leadDelivery";
import { saveLead, type LeadFields, type LeadKind } from "@/lib/leads";
import { FORM_ERRORS } from "@/lib/formMessages";
import { isLeadEmail } from "@/lib/leadEmail";
import { consumeRateLimit } from "@/lib/rateLimit";

/* Приём заявок со всех форм. Проверяем заново на сервере: клиентской проверке верить нельзя.
   Сейчас заявка пишется в data/leads.jsonl; отправка менеджерам — отдельная задача. */

const KINDS: LeadKind[] = ["callback", "question", "custom", "cruise"];
const LIMIT = 300;
const FIELDS: (keyof LeadFields)[] = [
  "name", "phone", "email", "comment", "date", "count", "where", "question", "contact",
  "cruiseId", "cruise", "cabin", "cabinNumber", "deck", "adults", "children",
];

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const phoneOk = (v: string) => v.replace(/\D/g, "").length === 11;

function clientIp(request: Request) {
  const h = request.headers;
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "Пустая заявка" }, { status: 400 });
  /* Ловушка для ботов: у людей поле всегда пустое. Отвечаем «ок», ничего не сохраняя. */
  if (str(body.website, 50)) return Response.json({ ok: true });

  const ip = clientIp(request);
  if (ip && !consumeRateLimit(`lead:${ip}`, 5, 10 * 60_000)) {
    return Response.json({ error: "Слишком много заявок. Попробуйте позже или позвоните нам." }, { status: 429 });
  }

  const kind = KINDS.includes(body.kind as LeadKind) ? (body.kind as LeadKind) : null;
  if (!kind) return Response.json({ error: "Неизвестный тип заявки" }, { status: 400 });

  const raw = (body.fields ?? {}) as Record<string, unknown>;
  const fields: LeadFields = {};
  for (const k of FIELDS) {
    const v = str(raw[k], k === "question" || k === "comment" ? 3000 : LIMIT);
    if (v) fields[k] = v;
  }
  if (!fields.name) return Response.json({ error: "Укажите имя" }, { status: 400 });
  if (!fields.phone || !phoneOk(fields.phone)) return Response.json({ error: "Укажите телефон полностью" }, { status: 400 });
  if (kind !== "question" && (!fields.email || !isLeadEmail(fields.email))) {
    return Response.json({ error: FORM_ERRORS.email }, { status: 400 });
  }
  if (body.consent !== true) return Response.json({ error: "Нужно согласие на обработку персональных данных" }, { status: 400 });

  let lead: Awaited<ReturnType<typeof saveLead>>;
  try {
    lead = await saveLead({ kind, source: str(body.source, 80), page: str(body.page, 300), fields });
  } catch {
    return Response.json({ error: "Не удалось отправить заявку. Позвоните нам: +7 (495) 741-49-41." }, { status: 500 });
  }

  /* Посетитель уже получил ответ: CRM и Шар не должны задерживать форму.
     Сбой любого из них виден в status/<id>.json и досылается следующей
     заявкой. */
  after(async () => {
    await deliverLead(lead);
    await retryPending(lead.id);
  });

  return Response.json({ ok: true });
}
