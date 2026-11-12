/* LIGHTSPEED — клиентская половина: загрузить индекс один раз и искать по нему.

   Загрузка идёт по адресу, который сервер положил в <meta name="lightspeed">
   (см. app/layout.tsx). Meta, а не пропсы через десяток компонентов:
   искать умеют оба бара — на главной и на выдаче, — а протаскивать
   строку через Search → SearchBar → Results значит связать три файла
   ради одного значения, которое одинаково для всей страницы. */

import { createSearcher, type LsIndex, type LsSearcher } from "@/lib/lightspeed/core.mjs";

/* Кэшируется промис, а не результат. Разница принципиальна: два бара на
   одной странице монтируются одновременно, и к моменту, когда первый
   получит ответ, второй успел бы отправить второй такой же запрос.
   Промис существует с момента начала загрузки — второй вызывающий
   просто присоединяется к ожиданию. Тот же приём, что в loadDict
   (lib/tours.ts), здесь он важнее: файл больше. */
let searcherPromise: Promise<LsSearcher | null> | null = null;

function indexUrl(): string {
  if (typeof document === "undefined") return "";
  return document.querySelector<HTMLMetaElement>('meta[name="lightspeed"]')?.content || "";
}

export function loadIndex(): Promise<LsSearcher | null> {
  if (!searcherPromise) {
    const url = indexUrl();
    if (!url) return Promise.resolve(null);

    searcherPromise = fetch(url, {
      /* force-cache осмыслен именно здесь: имя файла содержит хеш
         содержимого, поэтому по этому адресу лежит навсегда одно и то
         же. Изменится индекс — изменится адрес. Перепроверять нечего,
         и браузер не отправит даже условный запрос. */
      cache: "force-cache",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((index: LsIndex) => createSearcher(index))
      .catch((err) => {
        console.warn("LIGHTSPEED: индекс не загрузился:", err);
        /* Сбрасываем промис, чтобы следующая попытка была настоящей, а
           не переиспользовала отказ навсегда. */
        searcherPromise = null;
        return null;
      });
  }
  return searcherPromise;
}

/* ---------- Прогрев ----------
   Индекс нужен не в момент отрисовки, а в момент первого нажатия
   клавиши — то есть почти наверняка позже. Но и ждать первого нажатия
   нельзя: тогда пользователь оплатит загрузку своим ожиданием.
   Компромисс: начать загрузку, когда браузер освободится. */
export function warmIndex(): void {
  if (typeof window === "undefined") return;
  const start = () => void loadIndex();
  if ("requestIdleCallback" in window) {
    (window as Window & { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void })
      .requestIdleCallback(start, { timeout: 2000 });
  } else {
    setTimeout(start, 200);
  }
}
