import Image from "next/image";

import Price from "@/components/cruise/Price";
import { dateRu, plural } from "@/lib/cruises/format";
import type { Excursion, Port } from "@/lib/cruises/api";

const time = (iso: string | null) => (iso ? iso.slice(11, 16) : "");

function Visit({ port }: { port: Port }) {
  const a = time(port.arrival), d = time(port.departure);
  if (port.timeHidden || !a) return null;
  /* Начало и конец в 00:00/23:59 - служебные значения целого дня в порту, не время отхода. */
  const wholeDay = a === "00:00" && (d === "23:59" || d === "00:00");
  if (wholeDay) return <span>Стоянка весь день</span>;
  return a === d ? <span>{a}</span> : <span>{a} — {d || "…"}</span>;
}

function ExcursionItem({ e }: { e: Excursion }) {
  const meta = [e.kind, e.length && `${e.length}`, e.start && e.end && e.start !== e.end ? `${e.start}–${e.end}` : ""].filter(Boolean).join(" · ");
  return (
    <li className="cp-exc">
      <details>
        <summary>
          <span className="cp-exc__name">{e.name}</span>
          <span className="cp-exc__meta">{meta}</span>
          <span className={`cp-exc__price${e.included ? " is-included" : ""}`}>
            {e.included ? "Включена в стоимость" : e.priceAdult > 0 ? <>за доп. плату: <Price value={e.priceAdult} /></> : "по запросу"}
          </span>
        </summary>
        <div className="cp-exc__body">
          {e.text.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {!e.included && e.priceChild > 0 && <p className="cp-exc__child">Детям: <Price value={e.priceChild} /></p>}
        </div>
      </details>
    </li>
  );
}

/* Программа по портам: день, город, время стоянки, описание порта, фото города и экскурсии. Экскурсии свёрнуты,
   текст раскрывается без скриптов (details), поэтому страница полностью читается и без JS. */
export default function CruiseProgram({ ports, startDay }: { ports: Port[]; startDay: string }) {
  if (!ports.length) return null;
  const base = Date.parse(`${startDay}T00:00:00Z`);
  const dayNo = (p: Port) => (p.arrival ? Math.round((Date.parse(`${p.arrival.slice(0, 10)}T00:00:00Z`) - base) / 86_400_000) + 1 : null);

  return (
    <ol className="cp-program">
      {ports.map((p, i) => {
        const n = dayNo(p);
        const paid = p.excursions.filter((e) => !e.included).length;
        return (
          <li key={i} className="cp-day">
            <div className="cp-day__head">
              <span className="cp-day__no">{n && n > 0 ? `День ${n}` : `Порт ${i + 1}`}</span>
              <h3>{p.place}</h3>
              <p className="cp-day__when">
                {p.arrival && <span>{dateRu(p.arrival.slice(0, 10), false)}</span>}
                <Visit port={p} />
              </p>
            </div>
            {p.photos.length > 0 && (
              <ul className="cp-day__photos" aria-label={`Фото: ${p.place}`}>
                {p.photos.map((src) => (
                  <li key={src}>
                    <Image src={src} alt={`${p.place}`} fill sizes="(max-width: 640px) 50vw, 180px" quality={60} />
                  </li>
                ))}
              </ul>
            )}
            {p.text.map((t, k) => (
              <p key={k} className="cp-day__text">{t}</p>
            ))}
            {p.excursions.length > 0 && (
              <div className="cp-day__excursions">
                <p className="cp-day__excursions-title">
                  {p.excursions.length} {plural(p.excursions.length, "вариант экскурсии", "варианта экскурсий", "вариантов экскурсий")}
                  {paid > 0 ? ", часть за дополнительную плату" : ""}
                </p>
                <ul>
                  {p.excursions.map((e) => (
                    <ExcursionItem key={e.id || e.name} e={e} />
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
