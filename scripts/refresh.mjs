// Обновлятор каталога для Docker (вместо systemd timer): цикл «загрузить из ЛаВояж -> собрать lightspeed».
// Пишет в LIGHTSPEED_DIR (общий том с приложением) и в data/lavoyage (свой том). Приложение подхватит новый
// указатель само (lib/cruises/server.ts проверяет его раз в 30 с).
// REFRESH_EVERY_MIN - период, по умолчанию 360 (6 часов). При сбое прежние файлы остаются нетронутыми.
import { spawnSync } from 'node:child_process';

const EVERY_MIN = Number(process.env.REFRESH_EVERY_MIN ?? 360);
const log = (...a) => console.log(new Date().toISOString(), ...a);

function step(script, ...args) {
  const r = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', env: process.env });
  return r.status === 0;
}

async function once() {
  log('обновление каталога…');
  if (!step('scripts/lavoyage/fetch.mjs')) return log('загрузка не удалась, прежний каталог остаётся');
  if (!step('scripts/lavoyage/split-details.mjs')) return log('разбиение карточек не удалось, прежний каталог остаётся');
  if (!step('scripts/lightspeed/build.mjs', '--notify-indexnow')) return log('сборка не удалась, прежний каталог остаётся');
  log('каталог обновлён');
}

await once();
if (process.argv.includes('--once')) process.exit(0);
setInterval(once, EVERY_MIN * 60_000);
