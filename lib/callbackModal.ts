/* Открытие модалки заявки (components/CallbackModal/CallbackModal.tsx)
   из произвольного места сайта — кнопки живут в трёх не связанных друг
   с другом компонентах (Hero, Legal, страница тура), а сама модалка
   одна на весь сайт (смонтирована один раз в layout.tsx), иначе три
   диалога наложились бы друг на друга. CustomEvent — тот же приём, что
   и у lib/viewTransitionReady.ts, а не React Context: не нужно было
   заводить провайдер вокруг всего дерева ради одной модалки. */

export type CallbackModalContext = {
  tourId: string;
  tourTitle: string;
} | null;

const EVENT = "open-callback-modal";

export function openCallbackModal(context: CallbackModalContext = null) {
  window.dispatchEvent(new CustomEvent<CallbackModalContext>(EVENT, { detail: context }));
}

export function onOpenCallbackModal(handler: (context: CallbackModalContext) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<CallbackModalContext>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
