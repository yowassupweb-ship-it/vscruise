import Image from "next/image";

import Price from "@/components/cruise/Price";
import type { CabinCategory } from "@/lib/cruises/api";

/* Категории кают: фото, описание, удобства, цена (со скидкой, если есть). Описание длиннее трёх абзацев и список
   удобств длиннее восьми пунктов сворачиваются, чтобы карточки были одной высоты по смыслу, а не по объёму текста. */
export default function CruiseCabins({ cabins }: { cabins: CabinCategory[] }) {
  if (!cabins.length) return null;
  return (
    <ul className="cp-cabins">
      {cabins.map((k) => {
        const head = k.text.slice(0, 2);
        const rest = k.text.slice(2);
        const main = k.services.slice(0, 8);
        const more = k.services.slice(8);
        return (
          <li key={k.id} className="cp-cabin">
            {k.photos.length > 0 && (
              <div className="cp-cabin__photo">
                <Image src={k.photos[0]} alt={`Каюта ${k.name}`} fill sizes="(max-width: 640px) 100vw, 320px" quality={70} />
              </div>
            )}
            <div className="cp-cabin__body">
              <h3>{k.name}</h3>
              {head.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {rest.length > 0 && (
                <details>
                  <summary>Подробнее о каюте</summary>
                  {rest.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </details>
              )}
              {k.services.length > 0 && (
                <>
                  <ul className="cp-cabin__services" aria-label="Удобства в каюте">
                    {main.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  {more.length > 0 && (
                    <details>
                      <summary>Ещё {more.length}</summary>
                      <ul className="cp-cabin__services">
                        {more.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </div>
            <div className="cp-cabin__price">
              {k.discount > 0 && <span className="badge badge--brand">−{k.discount}%</span>}
              <b>
                от <Price value={k.price} />
              </b>
              {k.oldPrice ? (
                <s>
                  <Price value={k.oldPrice} />
                </s>
              ) : null}
              <a className="btn btn-outline" href="#cr-booking" data-cabin={k.name}>
                Выбрать
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
