"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

type Operator = { id: number; name: string };

type Props = {
  operators: Operator[];
  counts: Record<number, number>;
  selectedIds: number[];
  disabled: boolean;
  onChange: (ids: number[]) => void;
};

const norm = (s: string) => s.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();

export default function CompanyFilter({ operators, counts, selectedIds, disabled, onChange }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = new Set(selectedIds);
  const selectedNames = operators.filter((o) => selected.has(o.id)).map((o) => o.name);
  const summary = selectedIds.length === 0 ? "Все" : selectedNames.length === 1 ? selectedNames[0] : `Выбрано ${selectedIds.length}`;

  const list = useMemo(() => {
    const q = norm(query);
    return operators
      .filter((o) => selected.has(o.id) || (counts[o.id] ?? 0) > 0)
      .filter((o) => !q || norm(o.name).includes(q))
      .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name, "ru"));
  }, [operators, counts, query, selectedIds.join(",")]);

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

  const toggle = (opId: number) => {
    onChange(selected.has(opId) ? selectedIds.filter((v) => v !== opId) : [...selectedIds, opId]);
  };

  return (
    <div className="cat__promo-select company-filter">
      <div className={`cruise-select${open ? " is-open" : ""}`} ref={root}
        onKeyDown={(event) => {
          if (open && event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            trigger.current?.focus();
          }
        }}>
        <button type="button" className="cruise-select__trigger company-filter__trigger" ref={trigger}
          aria-label={`Компания: ${summary}`} aria-expanded={open} aria-controls={id}
          disabled={disabled || (!operators.length && !selectedIds.length)} onClick={() => setOpen((v) => !v)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01" /></svg>
          <span className="promo-filter__summary">Компания: {summary}</span><span className="caret" aria-hidden="true" />
        </button>
        <div id={id} className="cruise-select__menu" hidden={!open}>
          <label className="filter-search company-filter__search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
            <span className="visually-hidden">Поиск компании</span>
            <input className="inp" type="search" autoComplete="off" placeholder="Найти компанию" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {/* Не fieldset: в Chrome fieldset с overflow-y:auto не прокручивается колесом. */}
          <div className="promo-filter__choices company-filter__choices" role="group" aria-label="Компании-операторы">
            {list.map((op) => (
              <label key={op.id} className="ctl promo-filter__choice company-filter__choice">
                <input type="checkbox" checked={selected.has(op.id)} onChange={() => toggle(op.id)} />
                <span className="box" aria-hidden="true" />
                <span className="promo-filter__name company-filter__name">{op.name}</span>
                <small>{counts[op.id] ?? 0}</small>
              </label>
            ))}
            {!list.length && <p className="cat-help">Компания не найдена.</p>}
          </div>
          {selectedIds.length > 0 && <button type="button" className="btn btn-quiet btn-sm" onClick={() => { trigger.current?.focus(); onChange([]); }}>
            Сбросить выбор
          </button>}
        </div>
      </div>
    </div>
  );
}
