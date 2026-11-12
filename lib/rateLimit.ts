/* Троттлинг попыток входа в админку — простая защита от перебора
   пароля. В памяти процесса, не во внешнем хранилище: заводить
   отдельную БД ради счётчика неудачных попыток — непропорциональные
   затраты для одной админской формы. Сайт работает одним процессом
   (site-corp.service), так что счётчик общий для всех запросов;
   обнуляется он только при перезапуске. Совместно с искусственной
   задержкой на каждый логин (см. actions.ts) это поднимает стоимость
   подбора на порядки, оставаясь без внешней инфраструктуры. */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/* Изредка подчищаем устаревшие записи, чтобы Map не расти вечно на
   долгоживущем тёплом инстансе — не на каждый вызов, только раз в
   ~200 попыток любого ключа. */
let sweepCounter = 0;
function sweep(now: number) {
  if (++sweepCounter % 200 !== 0) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/* limit попыток за windowMs с фиксированным окном на key. Возвращает
   false, когда лимит исчерпан — вызывающий код должен ОТКАЗАТЬ в
   попытке, не проверяя пароль вовсе (не тратить время на compare и не
   давать лишний сигнал по таймингу). */
export function consumeRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count++;
  return true;
}
