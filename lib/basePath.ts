/* Префикс версии сайта (например /lavoyage для витрины на API ЛаВояж).
   Next.js сам добавляет basePath к <Link> и router.push; здесь — для ручных
   fetch, истории браузера и абсолютных путей к public. */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

export function withBasePath(path: string): string {
  if (!BASE_PATH || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}
