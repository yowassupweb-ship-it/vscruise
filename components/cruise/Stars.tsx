import { starsText } from "@/lib/cruises/format";

/* Скруглённая звезда (контур Material Rounded): мягкие вершины читаются на мелком размере лучше острой пятиконечной. */
const STAR = "M12 17.27l4.15 2.51c.76.46 1.69-.22 1.49-1.08l-1.1-4.72 3.67-3.18c.67-.58.31-1.68-.57-1.75l-4.83-.41-1.89-4.46c-.34-.81-1.5-.81-1.84 0L9.19 8.63l-4.83.41c-.88.07-1.24 1.17-.57 1.75l3.67 3.18-1.1 4.72c-.2.86.73 1.54 1.49 1.08l4.15-2.5z";

export function StarIcon({ on = true }: { on?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={on ? "is-on" : undefined} aria-hidden="true">
      <path d={STAR} />
    </svg>
  );
}

/* Класс судна иконками. Без total показаны только закрашенные звёзды (кратко: «4 звезды» превращается в ряд из четырёх),
   с total добавляются пустые до нужного числа (карточка флота: класс видно на фоне пятибалльной шкалы). */
export default function Stars({ n, total }: { n: number; total?: number }) {
  const count = total ?? n;
  return (
    <span className="fleet-stars" role="img" aria-label={n ? starsText(n) : "Класс не указан"}>
      {Array.from({ length: count }, (_, i) => <StarIcon key={i} on={i < n} />)}
    </span>
  );
}
