// Подготовка данных перед `next build` (Vercel, Docker, локально).
// Каталог ЛаВояж готовит scripts/lavoyage/fetch.mjs (data/lavoyage/cruises.json),
// здесь собираем индекс подсказок и каталог lightspeed в public/assets/data.
import { spawnSync } from 'node:child_process';

const run = (script) => {
  const r = spawnSync(process.execPath, [script], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

console.log('[prebuild] источник — ЛаВояж: собираем lightspeed из data/lavoyage/cruises.json');
run('scripts/lightspeed/build.mjs');
