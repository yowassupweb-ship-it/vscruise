/* Отправка заявки с формы на /api/leads (MBOX 429). Общая для всех форм:
   заявка, вопрос, подбор маршрута, отзыв. Бросает Error с текстом для
   посетителя, если сервер заявку не принял — форма показывает его и
   НЕ рисует «Заявка принята». */

import type { LeadFields, LeadKind } from "./leads";
import { withBasePath } from "./basePath";

export type LeadSubmission = {
  kind: LeadKind;
  /* Вариант формы или место на сайте — попадёт в письмо. */
  source?: string;
  fields: LeadFields;
  tour?: { id: string; title: string } | null;
  tours?: string | null;
  consent?: boolean;
  /* Ловушка для ботов — у людей всегда пусто. */
  website?: string;
};

export async function submitLead(lead: LeadSubmission): Promise<void> {
  let res: Response;
  try {
    res = await fetch(withBasePath("/api/leads"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead, page: window.location.pathname + window.location.search }),
    });
  } catch {
    throw new Error("Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.");
  }
  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  throw new Error(data?.error || "Не удалось отправить заявку. Попробуйте ещё раз.");
}
