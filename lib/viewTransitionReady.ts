/* Единая точка входа для View Transition API — переход «каталог → тур»
   (TourCard.tsx) и обратно («назад» в TourDetail.tsx). Раньше оба места
   звали document.startViewTransition сами по себе, порознь — из-за
   этого разошлись мелкие детали (защита от повторного вызова, снятие
   класса-маркера), и часть багов (мигание карточек при возврате, эффект
   иногда вообще не срабатывал) шла именно от этого разнобоя. Теперь
   обе стороны вызывают runViewTransition — одну и ту же логику.

   Синхронизация с реальной готовностью целевой стороны (нужного фото в
   DOM) — тем же способом в обе стороны: фото носит общий
   view-transition-name на обеих страницах (tour-photo-{id}), и обеим
   сторонам нужно просто дождаться, что оно уже в DOM у той страницы,
   куда идёт переход.

   startViewTransition(callback) с СИНХРОННЫМ колбэком снимает «после»-
   кадр примерно через один кадр отрисовки после возврата из колбэка —
   router.push/back у Next асинхронный (RSC-переход через несколько
   тиков React), и обычно не успевает уложиться в этот кадр: морф либо
   не срабатывает, либо срабатывает случайно, если сеть/кэш достаточно
   быстрые. Более ранняя версия ждала два requestAnimationFrame вручную
   — иногда они не наступали (фоновая вкладка, пропущенный кадр), и вся
   транзишен зависала по спека-таймауту, вешая саму навигацию.

   Здесь вместо угадывания числа кадров — настоящий сигнал: целевая
   сторона (TourDetail при переходе туда, Results при переходе назад)
   сама сообщает о своей готовности сразу после коммита своего дерева
   (useLayoutEffect, синхронно до отрисовки браузером). Есть и жёсткий
   потолок ожидания — тот самый защитный таймаут, которого не хватало
   версии с requestAnimationFrame: зависнуть здесь не может в принципе,
   максимум транзишен сыграет чуть позже. */

const READY_EVENT = "tour-view-transition-target-ready";
const READY_TIMEOUT_MS = 350;

/* Класс-маркер на <html> на время активной транзишены (см. globals.css
   .vt-active .tour) — карточки выдачи сами по себе всегда всплывают по
   opacity при монтировании (tour-card-in, results.css): это красиво на
   обычной загрузке ленты, но при возврате С СТРАНИЦЫ ТУРА карточки
   монтируются заново ровно в момент, когда транзишен завершается и
   отдаёт управление обратно обычному рендерингу — их собственная
   анимация всплытия совпадала по времени со сдачей транзишена и
   читалась как секундное мигание всей ленты. Класс глушит именно этот
   момент, не трогая анимацию при обычных заходах на страницу. */
const ACTIVE_CLASS = "vt-active";

type ViewTransition = {
  finished: Promise<void>;
};
type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => Promise<void>) => ViewTransition;
};

function signalViewTransitionTargetReady() {
  /* Двойной requestAnimationFrame, а не сразу dispatchEvent — «дерево
     закоммичено» (useLayoutEffect на той стороне) ещё не значит «уже
     нарисовано на экране»: свежесозданные <img> (это всегда новые DOM-
     узлы — Results.tsx при возврате монтируется заново целиком, а не
     обновляет существующие карточки) декодируются и красятся
     асинхронно, даже если байты уже лежат в HTTP-кэше браузера. Без
     этого запаса «после»-кадр транзишена иногда снимался на кадр раньше
     реальной покраски — картинки на экране «доезжали» уже после того,
     как переход формально сдал управление обратно, и казалось, что они
     не сразу встают на место. Первый rAF гарантирует, что кадр с новым
     деревом уже нарисован, второй — что декод/покраска успели пройти
     следом за этим кадром, а не всё ещё стоят в очереди на него же. */
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event(READY_EVENT));
    });
  });
}

function waitForViewTransitionTarget(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener(READY_EVENT, finish);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, READY_TIMEOUT_MS);
    window.addEventListener(READY_EVENT, finish);
  });
}

/* Целевая страница (TourDetail при переходе туда, Results при переходе
   назад) зовёт это сразу после коммита своего дерева — см. вызовы в
   TourDetail.tsx и Results.tsx. */
export { signalViewTransitionTargetReady };

/* id тура, которому сейчас (и только сейчас) можно носить
   view-transition-name. У КАЖДОЙ карточки в ленте своё имя
   (tour-photo-{id}) — оно нужно каждой, потому что заранее не известно,
   по какой карточке кликнут. Но при возврате со страницы тура старая
   страница несёт только ОДНО такое имя, а новая (лента) — сразу все:
   спека считает «лишние», не имеющие пары в старом снимке, отдельными
   самостоятельными слоями поверх root — в том числе поверх хедера,
   если верхний ряд карточек попадает туда же на экране. TourDetail
   выставляет сюда id тура, с которого уходит, перед стартом транзишены
   — Results.tsx на маунте временно снимает имя со всех карточек, кроме
   этой одной (см. useTransitionRestrictedTourId). */
let transitionTourId: string | null = null;

export function setTransitionTourId(id: string | null) {
  transitionTourId = id;
}

export function getTransitionTourId(): string | null {
  return transitionTourId;
}

/* Не даём запустить вторую транзишену, пока не отыграла первая —
   быстрый двойной клик иначе бросал DOMException прямо в
   startViewTransition (спека не разрешает начать новую транзишену,
   пока предыдущая не осела) и вторая навигация проваливалась молча. */
let transitionInFlight = false;

/* На мобильном сама механика не годится: снимки старой/новой страницы
   растровые (не живой DOM), а мобильный вьюпорт — это как раз тот
   случай, где вся страница целиком отличается от десктопа теснотой
   раскладки и частой сменой ширины при повороте — плюс слабее GPU,
   на котором тот же морф ощутимо менее плавный, чем на десктопе, и
   сама механика синхронизации (событие + таймаут) там менее надёжна
   из-за более грузных перерисовок. Проще и честнее вообще не запускать
   транзишен на этой ширине — переход остаётся мгновенным, без брака. */
const MOBILE_QUERY = "(max-width: 760px)";

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
}

export function runViewTransition(work: () => void) {
  const doc = document as ViewTransitionDocument;
  if (!doc.startViewTransition || transitionInFlight || isMobileViewport()) {
    work();
    return;
  }

  transitionInFlight = true;
  document.documentElement.classList.add(ACTIVE_CLASS);

  let transition: ViewTransition;
  try {
    transition = doc.startViewTransition(async () => {
      work();
      await waitForViewTransitionTarget();
    });
  } catch {
    /* API есть, но браузер синхронно отказался начать транзишену —
       переход всё равно должен случиться, просто без анимации. */
    transitionInFlight = false;
    document.documentElement.classList.remove(ACTIVE_CLASS);
    work();
    return;
  }

  transition.finished.finally(() => {
    transitionInFlight = false;
    document.documentElement.classList.remove(ACTIVE_CLASS);
  });
}
