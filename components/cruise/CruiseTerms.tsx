import { dateRu } from "@/lib/cruises/format";
import type { CruiseDiscount, CruiseDetails } from "@/lib/cruises/types";
import Disclosure from "./Disclosure";

export function CruiseInclusions({ include, additional }: Pick<CruiseDetails, "include" | "additional">) {
  return (
    <section aria-labelledby="cr-included-title">
      <h2 id="cr-included-title">Что входит в стоимость</h2>
      <div className="cp-included">
        {[
          { title: "Включено в стоимость", items: include, kind: "included" },
          { title: "Оплачивается отдельно", items: additional, kind: "extra" },
        ].filter(({ items }) => items.length).map(({ title, items, kind }) => (
          <div className="cp-included__group" data-kind={kind} key={kind}>
            <h3>{title}</h3>
            <ul className="cp-list">
              {items.map((item) => (
                <li key={item.text}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d={kind === "included" ? "m5 10 3 3 7-7" : "M5 10h10"} /></svg>
                  <div className="cp-list__body">
                    <span>
                      {item.text}
                      {item.link && <> <a className="cp-list__link" href={item.link} target="_blank" rel="noopener">подробнее</a></>}
                    </span>
                    {/* Подпункты и скрытые таблицы Infoflot (сборы по сезонам и т. п.) — свёрнуто под самим пунктом. */}
                    {item.details.length > 0 && (
                      <Disclosure className="cp-list__more" summary="Подробности">
                        <ul className="cp-list__sub">{item.details.map((d, i) => <li key={i}>{d}</li>)}</ul>
                      </Disclosure>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function DiscountList({ discounts }: { discounts: CruiseDiscount[] }) {
  return (
    <ul className="cp-discounts">
      {discounts.map(({ name, amount, start, end, text, surcharge }, index) => (
        <li key={index}>
          <span className="cp-discounts__amount" data-surcharge={surcharge}>{surcharge ? "+" : "−"}{Math.abs(amount)}%</span>
          <div>
            <h4>{name.replace(/\s+\d+(?:[.,]\d+)?\s*%\s*$/u, "") || name}</h4>
            {(start || end) && <p className="cp-discounts__dates">{start && `С ${dateRu(start)}`}{end && ` ${start ? "до" : "До"} ${dateRu(end)}`}</p>}
            {text.map((line, index) => <p key={index}>{line}</p>)}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CruiseOffers({ discounts, offers }: Pick<CruiseDetails, "discounts" | "offers">) {
  const reductions = discounts.filter(({ surcharge }) => !surcharge);
  const surcharges = discounts.filter(({ surcharge }) => surcharge);
  return (
    <section className="cp-terms" aria-labelledby="cr-offers-title">
      <h2 id="cr-offers-title">Скидки и условия</h2>
      {reductions.length > 0 && <div className="cp-terms__group"><h3>Скидки</h3><DiscountList discounts={reductions} /></div>}
      {surcharges.length > 0 && <div className="cp-terms__group"><h3>Доплаты</h3><DiscountList discounts={surcharges} /></div>}
      {offers.length > 0 && (
        <div className="cp-terms__group">
          <h3>Спецпредложения</h3>
          <div className="cp-offers">
            {offers.map(({ title, text }, index) => (
              <Disclosure key={index} className="cp-offer" summary={title}>
                <div className="cp-offer__body">{text.map((line, index) => <p key={index}>{line}</p>)}</div>
              </Disclosure>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
