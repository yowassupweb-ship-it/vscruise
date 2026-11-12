/* Открытие окна «Поделиться» (components/ShareModal/ShareModal.tsx) из
   любого места сайта: кнопки живут в карточке выдачи и на странице тура,
   а окно одно на весь сайт (смонтировано в layout.tsx). CustomEvent — тот
   же приём, что у lib/callbackModal.ts. */

export type ShareTarget = { url: string; title: string };

const EVENT = "open-share-modal";

export function openShareModal(target: ShareTarget) {
  window.dispatchEvent(new CustomEvent<ShareTarget>(EVENT, { detail: target }));
}

export function onOpenShareModal(handler: (target: ShareTarget) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<ShareTarget>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
