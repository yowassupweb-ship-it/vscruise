import type { CSSProperties } from "react";

import { dateRu } from "@/lib/cruises/format";
import type { Port } from "@/lib/cruises/types";
import { isSeaDay, PortTime } from "./CruiseProgram";

/* Остановок в ряду «змейки». Нечётные ряды идут справа налево, на краю линия делает поворот и спускается
   к следующему ряду. На телефоне (до 720 px) маршрут вертикальным списком, см. page.css. */
const COLS = 4;

export default function RouteOverview({ stops, ports, mapUrl }: { stops: string[]; ports?: Port[]; mapUrl?: string }) {
  const itinerary = ports?.filter(({ place }) => place && !isSeaDay(place));
  const route: Port[] = itinerary?.length ? itinerary : stops.map((place) => ({ place, arrival: null, departure: null, timeHidden: true, program: [], photos: [], excursions: [] }));
  if (!route.length && !mapUrl) return null;
  const cols = Math.min(COLS, route.length);

  return (
    <section className="route-overview" aria-labelledby="route-overview-title">
      <h2 id="route-overview-title">Ваш маршрут</h2>
      {route.length > 0 && <div className="route-overview__card">
        <ol className="route-overview__stops" style={{ "--cols": cols } as CSSProperties}>
          {route.map((port, index) => {
            const date = port.date ?? (port.arrival ?? port.departure)?.slice(0, 10);
            const label = index === 0 ? "Отправление" : index === route.length - 1 ? "Прибытие" : null;
            const row = Math.floor(index / cols);
            const pos = index % cols;
            const rtl = row % 2 === 1;
            const hasNext = index < route.length - 1;
            const turn = hasNext && pos === cols - 1;
            return (
              <li
                key={index}
                className={`${hasNext ? "has-next" : ""}${turn ? " is-turn" : ""}`.trim() || undefined}
                data-dir={rtl ? "rtl" : "ltr"}
                style={{ "--c": rtl ? cols - pos : pos + 1, "--r": row + 1 } as CSSProperties}
              >
                <span className="route-overview__marker" aria-hidden="true">
                  {label ? <svg viewBox="0 0 20 20"><path d="M10 17c3-3 5-5.5 5-8a5 5 0 1 0-10 0c0 2.5 2 5 5 8Z" /><circle cx="10" cy="9" r="1.5" /></svg> : index + 1}
                </span>
                <div className="route-overview__point">
                  {label && <span className="route-overview__label">{label}</span>}
                  <strong>{port.place}</strong>
                </div>
                <div className="route-overview__time">
                  {date && <time dateTime={date}>{dateRu(date, false)}</time>}
                  <PortTime port={port} />
                </div>
              </li>
            );
          })}
        </ol>
      </div>}
      {mapUrl && (
        <div className="route-overview__actions">
          <a className="btn btn-outline" href={mapUrl} target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5 9 3l6 3.5L21 3v14.5L15 21l-6-3.5L3 21zM9 3v14.5M15 6.5V21" /></svg>
            Карта маршрута
          </a>
        </div>
      )}
    </section>
  );
}
