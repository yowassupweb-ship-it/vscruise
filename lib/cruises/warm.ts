/* Клиентский прогрев страницы круиза: один раз на id, с небольшой задержкой, чтобы пролёт курсора по сетке карточек
   не поднимал десятки запросов к Infoflot. Отмена, если курсор ушёл раньше задержки. */
import { withBasePath } from "@/lib/basePath";

const done = new Set<number>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export function warmCruise(id: number, delay = 120) {
  if (typeof window === "undefined" || done.has(id) || timers.has(id)) return;
  timers.set(id, setTimeout(() => {
    timers.delete(id);
    done.add(id);
    fetch(withBasePath(`/api/warm/${id}`), { priority: "low" } as RequestInit).catch(() => done.delete(id));
  }, delay));
}

export function cancelWarm(id: number) {
  const t = timers.get(id);
  if (t) { clearTimeout(t); timers.delete(id); }
}
