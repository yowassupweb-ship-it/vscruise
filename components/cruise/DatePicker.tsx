"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";

import { monthName, plural } from "@/lib/cruises/format";

/* Выбор дат заезда (дизайн-система корпсайта, «Выбор даты»): активны только дни с заездами, под числом цена
   в тысячах («20,2 т»), остальные дни приглушены и не нажимаются. Диапазон: первое нажатие задаёт начало, второе
   конец; нажатие раньше начала переносит начало. Применяется сразу, кнопки «Применить» нет.
   Клавиши: стрелки двигаются по дням, Home и End к началу и концу недели. */

export type DayStats = Record<string, { count: number; min: number }>;

const WEEK = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const shortPrice = (rub: number) => `${(rub / 1000).toFixed(1).replace(".", ",")} т`;

export default function DatePicker({
  from, to, today, stats, onChange,
}: {
  from?: string; to?: string; today: string; stats?: DayStats; onChange: (range: { from?: string; to?: string }) => void;
}) {
  /* Открываемся на месяце выбранной даты или на месяце ближайшего заезда. */
  const firstDate = useMemo(() => (stats ? Object.keys(stats).sort()[0] : undefined), [stats]);
  const start = from ?? firstDate ?? today;
  const [ym, setYm] = useState<[number, number]>([Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1]);
  const [year, month] = ym;

  /* Данные каталога приходят после открытия страницы, а фильтры меняют ближайшую дату: если дата не выбрана,
     календарь переходит на месяц ближайшего заезда. */
  useEffect(() => {
    if (!from && firstDate) setYm([Number(firstDate.slice(0, 4)), Number(firstDate.slice(5, 7)) - 1]);
  }, [firstDate, from]);

  const lastDate = useMemo(() => (stats ? Object.keys(stats).sort().at(-1) : undefined), [stats]);
  const minYm = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  const maxYm = lastDate ? Number(lastDate.slice(0, 4)) * 12 + Number(lastDate.slice(5, 7)) - 1 : minYm + 24;
  const cur = year * 12 + month;
  const go = (delta: number) => {
    const next = Math.min(maxYm, Math.max(minYm, cur + delta));
    setYm([Math.floor(next / 12), next % 12]);
  };

  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => iso(year, month, i + 1))];

  const pick = (date: string) => {
    if (!from || to) onChange({ from: date, to: undefined });
    else if (date < from) onChange({ from: date, to: undefined });
    else onChange({ from, to: date });
  };

  const onKey = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? 7 : event.key === "ArrowUp" ? -7 : 0;
    if (!step) return;
    event.preventDefault();
    const base = new Date(`${date}T00:00:00Z`);
    for (let k = 1; k <= 62; k++) {
      const next = new Date(base.getTime() + step * k * 86_400_000).toISOString().slice(0, 10);
      const el = event.currentTarget.closest(".cal")?.querySelector<HTMLButtonElement>(`[data-date="${next}"]:not(:disabled)`);
      if (el) { el.focus(); return; }
      if (Math.abs(step) === 1 && k > 31) break;
    }
  };

  const inRange = (d: string) => !!from && !!to && d > from && d < to;
  const total = stats ? Object.values(stats).reduce((a, s) => a + s.count, 0) : 0;

  return (
    <div className="cal">
      <div className="cal__head">
        <button type="button" className="cal__nav" aria-label="Предыдущий месяц" disabled={cur <= minYm} onClick={() => go(-1)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10H4m5-5-5 5 5 5" /></svg>
        </button>
        <b aria-live="polite">{monthName(month + 1)} {year}</b>
        <button type="button" className="cal__nav" aria-label="Следующий месяц" disabled={cur >= maxYm} onClick={() => go(1)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>
        </button>
      </div>
      <div className="cal__week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="cal__grid" role="group" aria-label={`${monthName(month + 1)} ${year}`}>
        {cells.map((date, index) => {
          if (!date) return <span key={`e${index}`} />;
          const s = stats?.[date];
          const off = date < today || (!!stats && !s);
          const edge = date === from || date === to;
          const day = Number(date.slice(8));
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              disabled={off}
              aria-pressed={edge || inRange(date)}
              className={`cal__day${edge ? " is-edge" : inRange(date) ? " is-range" : ""}${date === today ? " is-today" : ""}`}
              aria-label={`${day} ${monthName(month + 1).toLowerCase()}${s ? `, ${s.count} ${plural(s.count, "заезд", "заезда", "заездов")}${s.min ? `, от ${s.min.toLocaleString("ru-RU")} рублей` : ""}` : off ? ", заездов нет" : ""}`}
              onClick={() => pick(date)}
              onKeyDown={(e) => onKey(e, date)}
            >
              <span>{day}</span>
              {s?.min ? <small>{shortPrice(s.min)}</small> : null}
            </button>
          );
        })}
      </div>
      {/* Пока даты не выбраны — подсказка; после выбора на её месте кнопка сброса (выбранный период и так виден в кнопке фильтра). */}
      {from ? (
        <div className="cal__foot">
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => onChange({ from: undefined, to: undefined })}>Сбросить даты</button>
        </div>
      ) : (
        <p className="cal__foot">{stats ? `Выберите дату заезда. Заездов: ${total.toLocaleString("ru-RU")}` : "Выберите дату заезда"}</p>
      )}
    </div>
  );
}
