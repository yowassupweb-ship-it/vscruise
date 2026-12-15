"use client";

import { useEffect, useId, useRef, useState } from "react";
import { promotionPalette } from "@/lib/cruises/promotions";

type Props = {
  groups: [string, number[]][];
  availableIds?: number[];
  selectedIds?: number[];
  disabled: boolean;
  onToggle: (ids: number[], checked: boolean) => void;
  onClear: () => void;
};

export default function PromotionFilter({ groups, availableIds, selectedIds, disabled, onToggle, onClear }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const available = new Set(availableIds);
  const selected = new Set(selectedIds);
  const choices = groups.map(([name, ids]) => ({
    name, ids, checked: ids.some((offer) => selected.has(offer)), available: ids.some((offer) => available.has(offer)),
  })).filter((choice) => choice.checked || choice.available);
  const checked = choices.filter((choice) => choice.checked);
  const summary = !selected.size ? "Все круизы" : checked.length === 1 ? checked[0].name
    : checked.length > 1 ? `Выбрано ${checked.length}` : "Выбрана акция";

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  return (
    <div className="cat__promo-select">
      <div className={`cruise-select${open ? " is-open" : ""}`} ref={root}
        onKeyDown={(event) => {
          if (open && event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            trigger.current?.focus();
          }
        }}>
        <button type="button" className="cruise-select__trigger promo-filter__trigger promotion-tone" ref={trigger} aria-label={`Акции: ${summary}`}
          data-palette={checked.length === 1 ? promotionPalette(checked[0].name) : undefined}
          aria-expanded={open} aria-controls={id} disabled={disabled || (!choices.length && !selected.size)}
          onClick={() => setOpen((value) => !value)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h7l7 7a1.5 1.5 0 0 1 0 2l-5 5a1.5 1.5 0 0 1-2 0l-7-7z" /><circle cx="6.7" cy="6.7" r="1" /></svg>
          <span className="promo-filter__summary">Акции: {summary}</span><span className="caret" aria-hidden="true" />
        </button>
        <div id={id} className="cruise-select__menu" hidden={!open}>
          <fieldset className="promo-filter__choices">
            <legend className="visually-hidden">Доступные акции</legend>
            {choices.map((choice) => (
              <label key={choice.name} className="ctl promo-filter__choice">
                <input type="checkbox" checked={choice.checked} onChange={(event) => onToggle(choice.ids, event.target.checked)} />
                <span className="box" aria-hidden="true" />
                <span className="promo-filter__name promotion-tone" data-palette={promotionPalette(choice.name)}>{choice.name}</span>
              </label>
            ))}
          </fieldset>
          {selected.size > 0 && <button type="button" className="btn btn-quiet btn-sm" onClick={() => {
            trigger.current?.focus();
            onClear();
          }}>Сбросить выбор</button>}
        </div>
      </div>
    </div>
  );
}
