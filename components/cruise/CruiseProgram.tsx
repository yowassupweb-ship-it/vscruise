import Price from "@/components/cruise/Price";
import { dateRu, plural } from "@/lib/cruises/format";
import type { Excursion, Port } from "@/lib/cruises/types";
import Disclosure from "./Disclosure";
import PhotoSet from "./PhotoSet";
import PortProgram from "./PortProgram";
import ReadMore from "./ReadMore";

const time = (iso: string | null) => (iso ? iso.slice(11, 16) : "");

export const isSeaDay = (place: string) => /^в\s+море$/iu.test(place.trim());
const hasTime = (port: Port) => !port.timeHidden && Boolean(port.arrival || port.departure);
const hasDetails = (port: Port) => hasTime(port) || port.program.length > 0 || port.photos.length > 0 || port.excursions.length > 0;

export function PortTime({ port }: { port: Pick<Port, "arrival" | "departure" | "timeHidden"> }) {
  const a = time(port.arrival), d = time(port.departure);
  if (port.timeHidden || (!a && !d)) return null;
  /* Начало и конец в 00:00/23:59 - служебные значения целого дня в порту, не время отхода. */
  const wholeDay = a === "00:00" && (d === "23:59" || d === "00:00");
  if (wholeDay) return <span>Стоянка весь день</span>;
  return !a || !d || a === d ? <span>{a || d}</span> : <span>{a} — {d}</span>;
}

/* Текст программы маршрута показывается целиком: его читают подряд, разворачивать каждый абзац — слишком много нажатий.
   Длинные описания экскурсий (от этого числа знаков) сворачиваются: четыре строки и «Читать полностью», иначе одна
   экскурсия занимает пол-экрана. День по-прежнему сворачивается целиком (Disclosure). */
const LONG_EXCURSION = 600;
const textLength = (lines: string[]) => lines.reduce((n, l) => n + l.length, 0);

/* Текст экскурсии приходит строками, пункты начинаются с «•»: собираем их в список, подписи с двоеточием выделяем. */
function ExcursionText({ lines }: { lines: string[] }) {
  const nodes = [];
  for (let i = 0; i < lines.length; i++) {
    const bullet = (t: string) => /^[•·]\s*/.test(t);
    if (bullet(lines[i])) {
      const items = [];
      while (i < lines.length && bullet(lines[i])) items.push(lines[i++].replace(/^[•·]\s*/, ""));
      i--;
      nodes.push(<ul className="cp-visit__list" key={i}>{items.map((t, k) => <li key={k}>{t}</li>)}</ul>);
    } else {
      nodes.push(<p className={lines[i].endsWith(":") ? "cp-visit__lead" : undefined} key={i}>{lines[i]}</p>);
    }
  }
  return <>{nodes}</>;
}

/* Экскурсия: плоская карточка. Название, условия и цена всегда на виду, под ними текст целиком. */
function ExcursionItem({ e }: { e: Excursion }) {
  const meta = [e.kind, e.length && `${e.length}`, e.start && e.end && e.start !== e.end ? `${e.start}–${e.end}` : ""].filter(Boolean).join(" · ");
  return (
    <li className="cp-exc">
      <div className="cp-exc__head">
        <span className="cp-exc__name">{e.name}</span>
        {meta && <span className="cp-exc__meta">{meta}</span>}
        <span className={`cp-exc__price${e.included ? " is-included" : ""}`}>
          {e.included ? "Включена в стоимость" : e.priceAdult > 0 ? <Price value={e.priceAdult} /> : "Цена по запросу"}
        </span>
      </div>
      {(e.text.length > 0 || (!e.included && e.priceChild > 0)) && (() => {
        const body = (
          <div className="cp-exc__body">
            <ExcursionText lines={e.text} />
            {!e.included && e.priceChild > 0 && <p className="cp-exc__child">Детям: <Price value={e.priceChild} /></p>}
          </div>
        );
        return textLength(e.text) > LONG_EXCURSION ? <ReadMore>{body}</ReadMore> : body;
      })()}
    </li>
  );
}

function PortVisit({ port }: { port: Port }) {
  const paid = port.excursions.filter((excursion) => !excursion.included).length;
  return (
    <li className="cp-visit">
      <div className="cp-visit__head">
        <h3>{port.place}</h3>
        <PortTime port={port} />
      </div>
      {port.program.length > 0 && <div className="cp-visit__text"><PortProgram blocks={port.program} /></div>}
      <PhotoSet photos={[...new Set(port.photos)]} label={`Фото: ${port.place}`} />
      {port.excursions.length > 0 && (
        <div className="cp-day__excursions">
          <p className="cp-day__excursions-title">
            {port.excursions.length} {plural(port.excursions.length, "вариант экскурсии", "варианта экскурсий", "вариантов экскурсий")}
            {paid > 0 && (paid === port.excursions.length ? " за дополнительную плату" : ", часть за дополнительную плату")}
          </p>
          <ul>
            {port.excursions.map((excursion, index) => (
              <ExcursionItem key={`${excursion.id}-${index}`} e={excursion} />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export default function CruiseProgram({ ports, startDay }: { ports: Port[]; startDay: string }) {
  const base = Date.parse(`${startDay}T00:00:00Z`);
  /* Фото города привязаны к остановке и повторяются при каждом заходе (отправление и возвращение в тот же город):
     показываем снимок один раз, при первом упоминании. */
  const shown = new Set<string>();
  const stops = ports.map((port) => {
    const fresh = [...new Set(port.photos)].filter((url) => !shown.has(url));
    fresh.forEach((url) => shown.add(url));
    return { ...port, photos: fresh };
  });
  const days: { date: string | undefined; ports: Port[] }[] = [];
  for (const port of stops) {
    const date = port.date ?? port.arrival?.slice(0, 10) ?? port.departure?.slice(0, 10);
    const previous = days.at(-1);
    if (date && previous?.date === date) previous.ports.push(port);
    else days.push({ date, ports: [port] });
  }

  return (
    <ol className="cp-program">
      {days.map(({ date, ports: visits }, index) => {
        const number = date ? Math.round((Date.parse(`${date}T00:00:00Z`) - base) / 86_400_000) + 1 : 0;
        const day = number > 0 ? number : null;
        const places = [...new Set(visits.map(({ place }) => place).filter(Boolean))].join(" — ") || "Программа дня";
        const summary = (
          <>
            <span className="cp-day__meta">
              <span className="cp-day__no">{day ? `День ${day}` : `Этап ${index + 1}`}</span>
              {date && <time dateTime={date}>{dateRu(date, false)}</time>}
            </span>
            <span className="cp-day__title">{places}</span>
          </>
        );
        if (!visits.some(hasDetails)) {
          return (
            <li key={index} className="cp-day">
              <div className="cp-day__card cp-day__card--static">
                <div className="cp-day__head cp-day__head--static">{summary}</div>
              </div>
            </li>
          );
        }
        return (
          <li key={index} className="cp-day">
            <Disclosure
              className="cp-day__card"
              headClassName="cp-day__head"
              defaultOpen={index === 0}
              summary={summary}
            >
              <ol className="cp-day__body" aria-label="Остановки дня">
                {visits.map((port, visit) => <PortVisit key={visit} port={port} />)}
              </ol>
            </Disclosure>
          </li>
        );
      })}
    </ol>
  );
}
