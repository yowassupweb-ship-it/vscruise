import Link from "next/link";

import { daysText } from "@/lib/cruises/format";
import { cruisePath } from "@/lib/cruises/landings";
import type { CardItem } from "./CruiseCard";
import CruisePhoto from "./CruisePhoto";
import SimilarRail from "./SimilarRail";

/* «Рекомендуем» под формой заявки на странице круиза — как на корпсайте (components/tour/SimilarTours.tsx): однострочная
   лента мини-карточек (фото, название или маршрут, длительность и цена, стрелка). Нужна и человеку (этот круиз не подошёл —
   вот соседние), и выдаче: у каждого круиза есть внутренние ссылки на другие с текстом маршрута.

   Сходство простое и объяснимое: общие реки весят больше всего (3), затем тот же город отправления (2), тот же теплоход (1)
   и близкая длительность (±1 день, 1). Тот же теплоход с тем же маршрутом не берём — это блок «Другие даты». Если совпадений
   мало, лента добирается ближайшими по длительности, затем ближайшими по дате: пустой блок хуже (как на корпе). */

const LIMIT = 8;

type Item = CardItem & { city?: string };

export function similarCruises(current: Item, pool: Item[]): Item[] {
  const rivers = new Set(current.rivers);
  const score = (t: Item) =>
    t.rivers.filter((r) => rivers.has(r)).length * 3 +
    (current.city && t.city === current.city ? 2 : 0) +
    (current.ship && t.ship?.id === current.ship.id ? 1 : 0) +
    (Math.abs(t.days - current.days) <= 1 ? 1 : 0);
  const seen = new Set<string>();
  /* Сначала по сходству, потом отсев повторов: остаётся самый похожий из одинаковых. Одна карточка на маршрут (на любом
     теплоходе) и одна на название программы, иначе лента из шести «Казань – Москва» или «Экспедиций «Созвездия»» подряд. */
  const fresh = (t: Item) => {
    const keys = [`r:${t.route}`, ...(t.title ? [`t:${t.title}`] : [])];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  };
  return pool
    .filter((t) => t.id !== current.id && t.sea === current.sea)
    .filter((t) => !(t.ship?.id === current.ship?.id && t.route === current.route))
    .map((t) => ({ t, s: score(t), d: Math.abs(t.days - current.days) }))
    .sort((a, b) => b.s - a.s || a.d - b.d || a.t.start.localeCompare(b.t.start))
    .filter((x) => fresh(x.t))
    .slice(0, LIMIT)
    .map((x) => x.t);
}

export default function CruiseSimilar({ items, photoOf }: { items: Item[]; photoOf: (shipId?: number) => string | undefined }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="cruise-similar-title">
      <h2 className="cruise-similar__title" id="cruise-similar-title">Рекомендуем</h2>
      <SimilarRail>
        {items.map((t) => (
          <li key={t.id}>
            {/* Карточка целиком — не ссылка: на круиз ведут название (видимый анкор) и стрелка внизу, как на корпе. */}
            <div className="cruise-similar__item">
              <span className="cruise-similar__img"><CruisePhoto src={photoOf(t.ship?.id)} alt="" sizes="260px" /></span>
              <Link className="cruise-similar__name" href={cruisePath(t.id)}>{t.title || t.route}</Link>
              {t.title && <span className="cruise-similar__route">{t.route}</span>}
              <span className="cruise-similar__foot">
                <span className="cruise-similar__meta">
                  {daysText(t.days)}
                  {t.price > 0 && <span className="cruise-similar__price">от {t.price.toLocaleString("ru-RU")} ₽</span>}
                </span>
                {/* Стрелка — вторая ссылка на тот же круиз, для скринридера и Tab это дубль названия, поэтому спрятана. */}
                <Link className="cruise-similar__go" href={cruisePath(t.id)} aria-hidden="true" tabIndex={-1}>
                  <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 9h11M10 4l5 5-5 5" />
                  </svg>
                </Link>
              </span>
            </div>
          </li>
        ))}
      </SimilarRail>
    </section>
  );
}
