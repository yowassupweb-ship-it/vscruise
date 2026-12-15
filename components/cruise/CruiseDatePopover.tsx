import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { dateRange } from "@/lib/cruises/format";
import { cruisePath } from "@/lib/cruises/landings";
import { useCardPopover } from "./useCardPopover";
import { useTablePopover } from "./useTablePopover";

export default function CruiseDatePopover({ range, more, total, days, cruiseId, alternatives, table = false }: {
  range: string;
  more: string;
  total: number;
  days: number;
  cruiseId: number;
  alternatives: { id: number; start: string; price: number }[];
  table?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useCardPopover();
  const expanded = mode === "hover" || mode === "open";
  useTablePopover(table && expanded, trigger, panel);

  useEffect(() => {
    if (!mode) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setMode(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [mode, setMode]);

  return (
    <span className="cruise-card__date-picker" ref={root}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setMode((current) => current ?? "pending"); }}
      onPointerLeave={() => {
        const focused = root.current?.contains(document.activeElement);
        setMode((current) => current === "pending" || (current === "hover" && !focused) ? null : current);
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMode(null); }}
      onKeyDown={(event) => {
        if (mode && event.key === "Escape") {
          event.preventDefault();
          trigger.current?.focus();
          setMode(null);
        }
      }}>
      <button className={table ? "cat-table__date-trigger" : "cruise-card__dates"} type="button" ref={trigger} aria-label={`${range}, ещё ${more}`}
        aria-expanded={expanded} aria-controls={id}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setMode((current) => current === "open" ? current : "hover"); }}
        onClick={() => setMode((current) => current === "open" ? null : "open")}>
        <span>{range}</span><span className={table ? "cat-table__extra-dates" : "cruise-card__plus"}>{table ? "ещё " : "+"}{more}</span>
      </button>
      <span className={`cruise-card__pop${table ? " cat-table__floating" : ""}`} id={id} role="list" hidden={!expanded}
        ref={panel} popover={table ? "manual" : undefined}>
        {alternatives.map((date) => (
          <span key={date.id} role="listitem">
            <Link href={cruisePath(date.id)} className={date.id === cruiseId ? "is-current" : undefined}
              aria-current={date.id === cruiseId || undefined}>
              <span>{dateRange(date.start, days)}</span>
              {date.price > 0 && <small>от {date.price.toLocaleString("ru-RU")} ₽</small>}
            </Link>
          </span>
        ))}
        {total > alternatives.length && <span className="cruise-card__pop-more" role="listitem">и ещё {total - alternatives.length}</span>}
      </span>
    </span>
  );
}
