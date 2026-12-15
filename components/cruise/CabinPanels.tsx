"use client";

import { useId, useState, type ReactNode } from "react";
import { Collapse } from "./Disclosure";

/* Дополнительные сведения о каюте (свободные каюты, подробное описание) — переключателем в одну строку: открыта
   не больше одной панели, другая кнопка заменяет её содержимое, повторное нажатие закрывает. Две раскрывашки подряд
   раскрывались вместе и растягивали карточку. */
export default function CabinPanels({ panels }: { panels: { id: string; label: ReactNode; content: ReactNode }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const uid = useId();
  if (!panels.length) return null;
  return (
    <div>
      <div className="cabin-panels__bar">
        {panels.map((p) => (
          <button key={p.id} type="button" className="cabin-panels__toggle" aria-expanded={open === p.id}
            aria-controls={`${uid}-${p.id}`} onClick={() => setOpen(open === p.id ? null : p.id)}>
            {p.label}
            <span className="caret" aria-hidden="true" />
          </button>
        ))}
      </div>
      {panels.map((p) => (
        <div key={p.id} className={open === p.id ? "disc is-open" : "disc"}>
          <Collapse open={open === p.id} id={`${uid}-${p.id}`}>
            <div className="cabin-panels__panel">{p.content}</div>
          </Collapse>
        </div>
      ))}
    </div>
  );
}
