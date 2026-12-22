import type { ReactNode } from "react";

import type { CabinCategory } from "@/lib/cruises/types";
import type { CruiseLeadContext } from "@/lib/cruiseLead";
import CruiseLeadButton from "./CruiseLeadButton";
import CruiseGallery from "./CruiseGallery";
import CabinPanels from "./CabinPanels";
import { withBasePath } from "@/lib/basePath";

/* Категории кают: фото-«пачка», название, короткое описание, значки с фактами, цена (со скидкой, если есть).
   Факты из текста (номера кают, площадь, вместимость) вынимаем в значки, несколько удобств тоже значками,
   а подробное описание и полный список удобств прячем за одной ссылкой: карточка не растёт на пол-экрана. */

type Fact = { kind: "cabins" | "area" | "capacity"; label: string };

const ICONS: Record<Fact["kind"], ReactNode> = {
  cabins: <><path d="M13 4h3a2 2 0 0 1 2 2v14" /><path d="M2 20h3" /><path d="M13 20h9" /><path d="M10 12v.01" /><path d="M13 4.56v16.16a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.52-1.94l4-1A2 2 0 0 1 13 4.56Z" /></>,
  area: <><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M21 8V5a2 2 0 0 0-2-2h-3" /><path d="M3 16v3a2 2 0 0 0 2 2h3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></>,
  capacity: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
};

const SENTENCE = /(?<=[.!?])\s+/u;

/* Удобства, которые влияют на выбор каюты, выносим значками с иконкой Infoflot (по частоте в API: санузел и кондиционер
   у 70% кают, окно у 60%, балкон у 16%). Шкаф, радио, зеркало, тапочки есть почти везде — они только в полном списке.
   Порядок здесь — порядок значков; подпись короткая, полное название в подсказке. */
const KEY_SERVICES: [RegExp, (name: string) => string][] = [
  [/ванн|санузел|туалет|душ/iu, () => "Санузел в каюте"],
  [/кондиционер|кондиционирован/iu, () => "Кондиционер"],
  [/балкон/iu, () => "Балкон"],
  [/иллюминатор/iu, () => "Иллюминатор"],
  [/окн/iu, (n) => (/панорам/iu.test(n) ? "Панорамное окно" : "Окно")],
  [/холодильник|мини-бар/iu, (n) => (/мини-бар/iu.test(n) ? "Мини-бар" : "Холодильник")],
  [/телевизор/iu, () => "Телевизор"],
  [/сейф/iu, () => "Сейф"],
  [/wi-?fi|интернет/iu, () => "Wi-Fi"],
  [/кроват|диван|спальн/iu, (n) => n.replace(/\s*\(.*$/u, "")],
];
const MAX_KEY = 6;
const MAX_FREE_SHOWN = 8;

function keyServices(services: string[]) {
  const picked: { label: string; name: string }[] = [];
  for (const [re, label] of KEY_SERVICES) {
    const name = services.find((s) => re.test(s) && !picked.some((p) => p.name === s));
    if (name && !picked.some((p) => p.label === label(name))) picked.push({ label: label(name), name });
    if (picked.length >= MAX_KEY) break;
  }
  return picked;
}

/* Свободные каюты по палубам: подпись «Палуба №4» (номер из названия «Палуба 4»; «Главная палуба» остаётся как есть) и номера кают.
   Видно до 8 номеров, остальные за плашкой «+N» (раскрывается без скриптов, <details>). Палубы по номеру. */
function freeByDeck(list: { name: string; deck: string }[]) {
  const decks = new Map<string, string[]>();
  for (const { name, deck } of list) decks.set(deck, [...(decks.get(deck) ?? []), name]);
  return [...decks]
    .sort(([a], [b]) => a.localeCompare(b, "ru", { numeric: true }))
    .map(([deck, names]) => ({ deck, num: deck.match(/^палуба\s+(\d+)$/iu)?.[1] ?? null, names }));
}
/* «К категории … относятся каюты: 107–110.» → «Каюты 107–110»; «Площадь каюты ≈ 12 м².» → «12 м²»;
   «Максимальная вместимость: 2 человека.» → «до 2 чел.». Остальные предложения остаются текстом. */
function splitText(text: string[]) {
  const facts: Fact[] = [];
  const paragraphs: string[] = [];
  for (const paragraph of text) {
    const kept: string[] = [];
    for (const sentence of paragraph.split(SENTENCE)) {
      let m: RegExpMatchArray | null;
      if ((m = sentence.match(/относ\S*\s+кают\S*:\s*(.+?)\.?$/iu))) facts.push({ kind: "cabins", label: `Каюты ${m[1]}` });
      else if ((m = sentence.match(/Площадь\s+(?:каюты\s*)?[≈~]?\s*([\d.,]+)\s*м/iu))) facts.push({ kind: "area", label: `${m[1].replace(/[.,]$/, "")} м²` });
      else if ((m = sentence.match(/вместимость:\s*(\d+)/iu))) facts.push({ kind: "capacity", label: `до ${m[1]} чел.` });
      else kept.push(sentence);
    }
    if (kept.length) paragraphs.push(kept.join(" "));
  }
  return { facts, paragraphs };
}

/* Кнопка «Отправить заявку» открывает форму для категории, номер свободной каюты — для конкретной каюты. */
export default function CruiseCabins({ cabins, lead: cruiseLead, note }: { cabins: CabinCategory[]; lead: Omit<CruiseLeadContext, "level">; note?: string | null }) {
  if (!cabins.length) return null;
  const orderedCabins = cabins.toSorted((a, b) => Number(a.soldOut) - Number(b.soldOut));
  return (
    <>
    {note && <p className="cp-cabins__note">{note}</p>}
    <ul className="cp-cabins">
      {orderedCabins.map((k) => {
        const title = k.hotel && /^\d+[-‑]местное$/iu.test(k.name) ? `${k.name} размещение` : k.name;
        const { facts, paragraphs } = splitText(k.text);
        const [lead, ...rest] = paragraphs;
        const shown = keyServices(k.services);
        const hiddenCount = k.services.length - shown.length;
        const hasMore = rest.length > 0 || hiddenCount > 0;
        const free = k.hotel ? [] : freeByDeck(k.freeCabins);
        const category = { name: k.name, price: k.price, hotel: k.hotel };
        const cabinButton = (n: string, deck: string) => (
          <CruiseLeadButton key={n} className="cp-free__cabin" label={`Заявка на каюту №${n}`} context={{ ...cruiseLead, level: "cabin", category, cabin: { number: n, deck } }}>{n}</CruiseLeadButton>
        );
        return (
          <li key={k.id} className={k.soldOut ? "cp-cabin cp-cabin--sold-out" : "cp-cabin"}>
            {k.photos.length > 0 && (
              <div className="cp-cabin__photo">
                <CruiseGallery compact fullscreen label={`Фото: ${title}`} sizes="(max-width: 600px) 86vw, (max-width: 960px) 42vw, 224px" images={[...new Set(k.photos)].map((src) => ({ src, alt: title }))} />
              </div>
            )}
            <div className="cp-cabin__body">
              <h3>{title}</h3>
              {lead && <p>{lead}</p>}
              {facts.length > 0 && (
                <ul className="cp-cabin__facts" aria-label="Характеристики">
                  {facts.map((f) => (
                    <li key={f.label}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[f.kind]}</svg>
                      {f.label}
                    </li>
                  ))}
                </ul>
              )}
              {shown.length > 0 && (
                <ul className="cp-cabin__services" aria-label={k.hotel ? "Удобства" : "Удобства в каюте"}>
                  {shown.map(({ label, name }) => (
                    <li key={label} title={name !== label ? name : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {k.serviceIcons[name] && <img src={k.serviceIcons[name].startsWith("/") ? withBasePath(k.serviceIcons[name]) : k.serviceIcons[name]} alt="" width={18} height={18} loading="lazy" decoding="async" />}
                      {label}
                    </li>
                  ))}
                  {hiddenCount > 0 && <li className="cp-cabin__services-more">ещё {hiddenCount}</li>}
                </ul>
              )}
              <CabinPanels panels={[
                ...(free.length > 0 ? [{ id: "free", label: <span className="cp-free__head"><b>Свободные каюты</b><span>{k.freeCabins.length}</span></span>, content: (
                  <ul className="cp-free__decks">
                      {free.map((d) => (
                        <li key={d.deck}>
                          <span className="cp-free__deck">{d.num ? `Палуба №${d.num}` : d.deck || "Палуба"}</span>
                          <span className="cp-free__cabins">
                            {d.names.slice(0, MAX_FREE_SHOWN).map((n) => cabinButton(n, d.num ? `Палуба №${d.num}` : d.deck))}
                            {d.names.length > MAX_FREE_SHOWN && (
                              <details className="cp-free__more">
                                <summary aria-label={`Ещё ${d.names.length - MAX_FREE_SHOWN} кают на палубе`}>+{d.names.length - MAX_FREE_SHOWN}</summary>
                                <span className="cp-free__cabins">{d.names.slice(MAX_FREE_SHOWN).map((n) => cabinButton(n, d.num ? `Палуба №${d.num}` : d.deck))}</span>
                              </details>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                ) }] : []),
                ...(hasMore ? [{ id: "more", label: "Подробное описание", content: (
                  <div className="cp-cabin__detail">
                    {rest.map((p, i) => <p key={i}>{p}</p>)}
                    {k.services.length > 0 && <p><b>Удобства:</b> {k.services.join(", ")}.</p>}
                  </div>
                ) }] : []),
              ]} />
            </div>
            <div className="cp-cabin__price">
              {k.soldOut ? (
                <>
                  <span className="cp-cabin__status">Свободных мест нет</span>
                  <CruiseLeadButton className="cp-cabin__cta cp-cabin__cta--waitlist" context={{ ...cruiseLead, level: "waitlist", category }}>
                    Лист ожидания
                  </CruiseLeadButton>
                </>
              ) : (
                <>
                  {k.discount > 0 && <span className="badge badge--brand">Скидка {k.discount}%</span>}
                  <span className="cp-cabin__from">Цена за человека</span>
                  <b>{k.price.toLocaleString("ru-RU")} ₽</b>
                  {k.oldPrice && <s>{k.oldPrice.toLocaleString("ru-RU")} ₽</s>}
                  <CruiseLeadButton className="cp-cabin__cta" href="#cr-booking" context={{ ...cruiseLead, level: "category", category }}>
                    Отправить заявку
                  </CruiseLeadButton>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
    </>
  );
}
