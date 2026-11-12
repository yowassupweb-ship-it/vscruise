/* Стрелки листалки — один вид для всех лент сайта («Рекомендуем» на странице
   тура, «Коллекции» и «Популярные маршруты» на главной): просто стрелка без
   кружка, тёмная, при наведении оранжевая. Стили — rail-arrow.css.

   RailArrow — одна стрелка. Положение задаёт вызывающий: класс
   rail-arrow--edge-prev / rail-arrow--edge-next выносит её за край ленты
   (родитель — position:relative; высоту центра можно сдвинуть переменной
   --rail-arrow-top), без них стрелка встаёт в поток.

   RailArrows — пара «назад / вперёд» в одну строку (под лентой). */

const Glyph = ({ dir }: { dir: "prev" | "next" }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "prev" ? "M15 9H4M8 4 3 9l5 5" : "M3 9h11M10 4l5 5-5 5"} />
  </svg>
);

type RailArrowProps = {
  dir: "prev" | "next";
  label: string;
  onClick: () => void;
  /* Лента упёрлась в край: стрелка тускнеет и не нажимается. У бесконечных
     лент не передаётся — стрелка всегда активна. */
  disabled?: boolean;
  className?: string;
};

export function RailArrow({ dir, label, onClick, disabled, className }: RailArrowProps) {
  return (
    <button
      className={`rail-arrow rail-arrow--${dir}${className ? ` ${className}` : ""}`}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Glyph dir={dir} />
    </button>
  );
}

type RailArrowsProps = {
  prevLabel: string;
  nextLabel: string;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  className?: string;
};

export function RailArrows({ prevLabel, nextLabel, onPrev, onNext, prevDisabled, nextDisabled, className }: RailArrowsProps) {
  return (
    <div className={`rail-arrows${className ? ` ${className}` : ""}`}>
      <RailArrow dir="prev" label={prevLabel} onClick={onPrev} disabled={prevDisabled} />
      <RailArrow dir="next" label={nextLabel} onClick={onNext} disabled={nextDisabled} />
    </div>
  );
}
