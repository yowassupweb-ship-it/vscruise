// Регрессионная проверка морского каталога после переноса дизайна. Запуск при работающем dev-сервере:
//   node scripts/check-sea.mjs [http://localhost:3006]
// Проверяет то, что перенос дизайна из копии дизайнера обычно затирает: пресет sea, подписи, скрытый счётчик кают.
import { readFile } from 'node:fs/promises';

const base = process.argv[2] || 'http://localhost:3006';
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}`); if (!cond) failed++; };
const page = async (p) => { const r = await fetch(base + p, { signal: AbortSignal.timeout(120_000) }); return { status: r.status, html: await r.text() }; };
const count = (html) => Number(html.match(/Найдено\s*<b>([\d\s ]+)/)?.[1].replace(/\D/g, '') || 0);
const cards = (html) => (html.match(/cruise-card__title/g) || []).length;

// 1. исходники: маркеры морских правок на месте
const src = async (f) => readFile(f, 'utf8');
for (const [file, marks] of Object.entries({
  'components/cruise/CruiseCard.tsx': ['item.sea', 'vessel', '!item.sea &&'],
  'components/cruise/CruiseSearchPanel.tsx': ['value.sea ?', '[dict, value.sea]'],
  'components/cruise/CatalogApp.tsx': ['sea: preset.sea'],
  'components/cruise/CatalogFilters.tsx': ['value.sea ?'],
  'components/cruise/CatalogPage.tsx': ['preset.sea === true', 'rootPath', '!sea &&'],
  'app/kruiz/[id]/page.tsx': ['c.sea ?'],
  'lib/cruises/filters.ts': ['sea?: boolean', 'sea: pick(f.sea, preset.sea)', 'sea: f.sea ?? false'],
  'lib/cruises/landings.ts': ['preset: { sea: true }'],
  'lib/lightspeed/catalog.mjs': ['seaA', 'q.sea != null'],
})) {
  const t = await src(file);
  for (const m of marks) ok(t.includes(m), `${file}: «${m}»`);
}

// 2. страницы
const river = await page('/kruizy');
const sea = await page('/morskie-kruizy');
ok(river.status === 200 && sea.status === 200, 'страницы /kruizy и /morskie-kruizy отвечают 200');
ok(cards(sea.html) > 0, `морской каталог не пуст (карточек: ${cards(sea.html)})`);
ok(count(sea.html) > 0 && count(sea.html) < 200, `морских заездов ${count(sea.html)} (ожидаем десятки, а не речные тысячи)`);
ok(count(river.html) > 1000, `речных заездов ${count(river.html)}`);
ok(!/Осталось\s+\d+\s+кают|Осталась\s+\d+\s+каюта/.test(sea.html), 'у морских нет условного счётчика кают');
ok(/Лайнер/.test(sea.html), 'у морских подпись «Лайнер»');
ok(!/Теплоход «/.test(sea.html), 'у морских нет «Теплоход «…»»');
ok(!/Расскажите, куда и когда хотите/.test(sea.html.split('cruise-card')[0] || ''), 'форма-заглушка не стоит выше каталога');

// 3. страница морского круиза (первый в выдаче)
const id = sea.html.match(/href="\/kruiz\/(\d+)"/)?.[1];
if (id) {
  const c = await page(`/kruiz/${id}`);
  ok(c.status === 200, `/kruiz/${id} (морской) отвечает 200`);
  ok(/Лайнер/.test(c.html) && !/<dt>Реки<\/dt>/.test(c.html), 'на странице морского круиза «Лайнер», «Моря»');
}
console.log(failed ? `\nПровалено: ${failed}` : '\nВсе проверки прошли');
process.exit(failed ? 1 : 0);
