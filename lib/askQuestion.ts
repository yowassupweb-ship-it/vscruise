/* Открытие модалки «Задать вопрос» (components/AskQuestionModal) — тот
   же приём, что у lib/callbackModal.ts: CustomEvent, а не React
   Context, модалка одна на весь сайт, смонтирована один раз в
   layout.tsx. У этой модалки нет контекста (ни один вызывающий не
   передаёт с чем её открыть) — событие без detail, но тот же общий
   паттерн ради единообразия, а не два разных способа открыть диалог
   на одном сайте. */

const EVENT = "open-ask-question-modal";

export function openAskQuestionModal() {
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function onOpenAskQuestionModal(handler: () => void): () => void {
  const listener = () => handler();
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
