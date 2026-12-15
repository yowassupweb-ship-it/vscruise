import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export async function catalogSeoState({ directory, cruises, observedAt, collectNotifications }) {
  let previous;
  try {
    previous = JSON.parse(await readFile(path.join(directory, 'seo-state.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const changedPaths = new Set(collectNotifications ? previous?.pending ?? [] : []);
  const current = {};
  for (const cruise of cruises) {
    const { id, start, end, days, route, title, ship, price, freeCabins, discount, promotions, points, photo } = cruise;
    const hash = createHash('sha256').update(JSON.stringify([
      start, end, days, route, title, ship, price, freeCabins > 0, discount, promotions, points, photo,
    ])).digest('hex');
    const old = previous?.cruises[id];
    current[id] = { hash, lastmod: old?.hash === hash ? old.lastmod : observedAt };
    if (collectNotifications && previous && old?.hash !== hash) changedPaths.add(`/kruiz/${id}`);
  }
  if (collectNotifications && previous) {
    for (const id of Object.keys(previous.cruises)) {
      if (!current[id]) changedPaths.add(`/kruiz/${id}`);
    }
    if (changedPaths.size) changedPaths.add('/kruizy');
  }
  return { cruises: current, pending: [...changedPaths] };
}

export function indexNowSettings(env) {
  const key = env.CRUISE_INDEXNOW_KEY;
  if (env.SEO_INDEXING_ENABLED !== 'true' || !/^[a-z0-9-]{8,128}$/i.test(key ?? '')) return null;
  try {
    const url = new URL(env.NEXT_PUBLIC_SITE_URL);
    return url.protocol === 'https:' ? { origin: url.origin, host: url.host, key } : null;
  } catch {
    return null;
  }
}

export async function submitIndexNow(settings, paths) {
  const { origin, host, key } = settings;
  // Отправляем только изменения. Неуспешную пачку оставляем в очереди до следующего обновления.
  for (let offset = 0; offset < paths.length; offset += 1000) {
    try {
      const response = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          host, key, keyLocation: `${origin}/indexnow-key.txt`,
          urlList: paths.slice(offset, offset + 1000).map((page) => new URL(page, origin).href),
        }),
      });
      if (!response.ok) {
        console.warn(`[IndexNow] HTTP ${response.status}; повторим при следующем обновлении`);
        return paths.slice(offset);
      }
    } catch {
      console.warn('[IndexNow] уведомление не доставлено; повторим при следующем обновлении');
      return paths.slice(offset);
    }
  }
  return [];
}
