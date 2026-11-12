import { useSyncExternalStore } from "react";

/* Избранное — список id туров в localStorage браузера: без аккаунтов,
   личное для устройства. Поделиться им можно ссылкой
   /izbrannoe?ids=1,2,3 (favoritesShareUrl) — получатель видит те же
   туры и может добавить их к себе.

   Подписка — useSyncExternalStore: сердечки на всех карточках и счётчик
   в хедере обновляются разом. Своё событие — для изменений в этой
   вкладке, "storage" — для изменений из других вкладок. */

const STORAGE_KEY = "vs-favorites";
const EVENT = "vs-favorites-change";
const EMPTY: string[] = [];

/* useSyncExternalStore сравнивает снимки по ссылке — парсим заново
   только когда поменялась сама строка в хранилище. */
let lastRaw: string | null = null;
let lastIds: string[] = EMPTY;

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* localStorage недоступен — избранное просто пустое */
  }
  if (raw === lastRaw) return lastIds;
  lastRaw = raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    lastIds = Array.isArray(parsed) ? parsed.map(String).filter((id) => /^\d+$/.test(id)) : EMPTY;
  } catch {
    lastIds = EMPTY;
  }
  return lastIds;
}

function write(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* переполнено или запрещено — выбор не сохранится */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/* На сервере и в первом кадре гидратации избранное пустое — сердечки
   «заливаются» сразу после неё. */
export function useFavorites(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/* Новые — в начало: последний отмеченный тур первым в списке. */
export function toggleFavorite(id: string) {
  const ids = read();
  write(ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids]);
}

export function addFavorites(add: string[]) {
  const ids = read();
  write([...add.filter((id) => !ids.includes(id)), ...ids]);
}

export function clearFavorites() {
  write([]);
}

export function parseIdsParam(value: string | null): string[] {
  if (!value) return [];
  return [...new Set(value.split(",").map((s) => s.trim()).filter((s) => /^\d+$/.test(s)))];
}

export function favoritesShareUrl(ids: string[]): string {
  return `${location.origin}/izbrannoe?ids=${ids.join(",")}`;
}
