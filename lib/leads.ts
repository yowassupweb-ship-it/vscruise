/* Заявки: типы (общие с клиентскими формами) и приём на сервере.
   Куда уходит заявка:
   - МоиДокументы и Шар — lib/leadDelivery.ts, уже после ответа посетителю;
   - LEADS_WEBHOOK_URL (если задан) - дополнительный POST JSON (Make, n8n, Telegram-бот);
   - data/leads.jsonl - локально и в Docker (том ./data), как резерв всегда, когда запись возможна.
   Если не получилось ни то ни другое - ошибка, и человек увидит «не удалось отправить», а не ложное «принято». */
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";

export type LeadKind = "callback" | "question" | "custom" | "cruise";

export type LeadFields = {
  name?: string;
  phone?: string;
  email?: string;
  comment?: string;
  date?: string;
  count?: string;
  where?: string;
  question?: string;
  contact?: string;
  /* «Круиз»: что именно выбрал человек. */
  cruiseId?: string;
  cruise?: string;
  cruises?: string;
  cabin?: string;
  adults?: string;
  children?: string;
  childAges?: string;
  /* Конкретная свободная каюта (модалка заявки, CruiseLeadModal): номер и палуба. */
  cabinNumber?: string;
  deck?: string;
};

export type Lead = {
  id: string;
  createdAt: string;
  kind: LeadKind;
  source?: string;
  page?: string;
  fields: LeadFields;
};

/* turbopackIgnore: папка записывается в рантайме (в Docker это том LEADS_DIR). Без метки сборщик кладёт в standalone-образ
   всю локальную data/ - сырой каталог и leads.jsonl с телефонами клиентов. */
const FILE = path.join(process.env.LEADS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data"), "leads.jsonl");

export async function saveLead(lead: Omit<Lead, "id" | "createdAt">): Promise<Lead> {
  const full: Lead = { ...lead, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString() };
  let delivered = false;

  const hook = process.env.LEADS_WEBHOOK_URL;
  if (hook) {
    try {
      const res = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(full),
        signal: AbortSignal.timeout(10_000),
      });
      delivered = res.ok;
    } catch {
      /* упадём на файл ниже */
    }
  }

  try {
    await mkdir(path.dirname(FILE), { recursive: true });
    await appendFile(FILE, JSON.stringify(full) + "\n", "utf8");
    delivered = true;
  } catch {
    /* диск недоступен для записи - полагаемся на webhook */
  }

  if (!delivered) throw new Error("Не удалось сохранить заявку");
  return full;
}

/* Последние заявки для повторной отправки в МоиДокументы и Шар. Файл
   append-only, поэтому читаем хвост: старые заявки повторно не нужны. */
export async function readLeads(limit = 200): Promise<Lead[]> {
  try {
    const text = await readFile(FILE, "utf8");
    const lines = text.split("\n").filter(Boolean).slice(-limit);
    return lines
      .map((line) => {
        try {
          return JSON.parse(line) as Lead;
        } catch {
          return null;
        }
      })
      .filter((lead): lead is Lead => Boolean(lead && lead.id));
  } catch {
    return [];
  }
}
