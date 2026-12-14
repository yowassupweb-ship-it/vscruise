/* Доставка заявок в два внешних места — CRM «МоиДокументы» и Шар — и
   статусы этих доставок.

   Заявка уже лежит в data/leads.jsonl, поэтому сбой CRM или Шара не
   превращается в «заявка не принята». У каждой заявки свой файл статуса в
   LEADS_DIR/status: по нему видно, куда ушло, а неушедшее досылается при
   следующей заявке (не старше суток). Повтор в Шар безопасен — он узнаёт
   заявку по id; в МоихДокументах номер заявки на сайте есть в комментарии
   обращения, а id уже созданного потенциального туриста хранится в статусе. */

import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { readLeads, type Lead } from "@/lib/leads";
import { sendLeadToMoidok } from "@/lib/moidokumenti";
import { sendLeadToShar } from "@/lib/sharLeads";

type ChannelStatus = {
  status: "pending" | "sent" | "failed" | "not_configured";
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  /* id потенциального туриста в МоихДокументах: если обращение не создалось,
     повтор не плодит второго туриста, а досоздаёт обращение к этому же. */
  touristId?: string | null;
};

type Delivery = {
  id: string;
  moidok: ChannelStatus;
  shar: ChannelStatus;
};

const ROOT = process.env.LEADS_DIR || path.join(process.cwd(), "data");
const DIR = path.join(ROOT, "status");

const empty = (): ChannelStatus => ({ status: "pending", attempts: 0, lastError: null, sentAt: null, touristId: null });

function fileFor(id: string) {
  return path.join(DIR, `${id}.json`);
}

async function readDelivery(id: string): Promise<Delivery> {
  try {
    const d = JSON.parse(await readFile(fileFor(id), "utf8")) as Partial<Delivery>;
    return { id, moidok: d.moidok || empty(), shar: d.shar || empty() };
  } catch {
    return { id, moidok: empty(), shar: empty() };
  }
}

async function writeDelivery(d: Delivery) {
  await mkdir(DIR, { recursive: true });
  const file = fileFor(d.id);
  const tmp = `${file}.tmp.${process.pid}`;
  await writeFile(tmp, JSON.stringify(d, null, 2));
  await rename(tmp, file);
}

async function update(
  d: Delivery,
  channel: "moidok" | "shar",
  result: { ok: true; touristId?: string } | { ok: false; error: string; notConfigured?: boolean; touristId?: string },
) {
  const prev = d[channel];
  const touristId = result.touristId || prev.touristId || null;
  d[channel] = result.ok
    ? { status: "sent", attempts: prev.attempts + 1, lastError: null, sentAt: new Date().toISOString(), ...(channel === "moidok" ? { touristId } : {}) }
    : {
        status: result.notConfigured ? "not_configured" : "failed",
        attempts: prev.attempts + 1,
        lastError: result.error.slice(0, 300),
        sentAt: null,
        ...(channel === "moidok" ? { touristId } : {}),
      };
}

export async function deliverLead(lead: Lead): Promise<Delivery> {
  const d = await readDelivery(lead.id);

  if (d.moidok.status !== "sent") {
    await update(d, "moidok", await sendLeadToMoidok(lead, { touristId: d.moidok.touristId }));
  }
  if (d.shar.status !== "sent") await update(d, "shar", await sendLeadToShar(lead));

  await writeDelivery(d);
  return d;
}

/* Досылка неушедшего: вызывается после каждой новой заявки. skipId —
   только что обработанная заявка, чтобы не долбить тот же сбой второй раз
   подряд. */
export async function retryPending(skipId?: string, max = 10): Promise<void> {
  let names: string[];
  try {
    names = (await readdir(DIR)).filter((n) => n.endsWith(".json")).sort().reverse();
  } catch {
    return;
  }

  const dayAgo = Date.now() - 24 * 3600_000;
  const leads = new Map((await readLeads(300)).map((l) => [l.id, l]));
  let sent = 0;

  for (const name of names) {
    if (sent >= max) break;
    const id = name.replace(/\.json$/, "");
    if (id === skipId) continue;

    const lead = leads.get(id);
    if (!lead || Date.parse(lead.createdAt) < dayAgo) continue;

    const d = await readDelivery(id);
    if (d.moidok.status === "sent" && d.shar.status === "sent") continue;

    await deliverLead(lead);
    sent += 1;
  }
}
