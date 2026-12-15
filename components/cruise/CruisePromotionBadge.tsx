import { useEffect, useId, useRef } from "react";
import { isBlackFriday, promotionGroupName, promotionPalette, type CruisePromotion } from "@/lib/cruises/promotions";
import { useCardPopover } from "./useCardPopover";

export default function CruisePromotionBadge({ offers, sailing }: { offers: CruisePromotion[]; sailing?: string }) {
  const [mode, setMode] = useCardPopover();
  const badge = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const sortedOffers = [...offers].sort((a, b) =>
    Number(isBlackFriday(b.title)) - Number(isBlackFriday(a.title)) || Number(Boolean(b.until)) - Number(Boolean(a.until)));
  const groups = new Map<string, Set<string>>();
  for (const offer of sortedOffers) {
    const name = promotionGroupName(offer.title);
    const conditions = groups.get(name);
    if (conditions) {
      if (offer.conditions) conditions.add(offer.conditions);
    } else groups.set(name, new Set(offer.conditions ? [offer.conditions] : []));
  }
  const title = promotionGroupName(sortedOffers[0].title);
  const extraCount = groups.size - 1;
  const expanded = mode === "hover" || mode === "open";

  useEffect(() => {
    if (!mode) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !badge.current?.contains(event.target)) setMode(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (badge.current?.contains(document.activeElement)) button.current?.focus();
      setMode(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [mode, setMode]);

  return (
    <div className="cruise-promo" ref={badge} onPointerLeave={() => setMode((current) => current === "open" ? current : null)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMode(null); }}>
      <button type="button" className="cruise-promo__badge promotion-tone" ref={button}
        data-palette={promotionPalette(title)} aria-expanded={expanded} aria-controls={id}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setMode((current) => current ?? "pending"); }}
        onClick={() => setMode((current) => current === "open" ? null : "open")}>
        <span>{title}</span>
        {extraCount > 0 && <span className="cruise-promo__count">+{extraCount}<span className="visually-hidden"> других предложений</span></span>}
      </button>
      <div className="cruise-promo__popover" id={id} hidden={!expanded}>
        <div className="cruise-promo__conditions" tabIndex={0} aria-label="Условия акций" role="region">
          {sailing && <p>Условия для заезда {sailing}</p>}
          {[...groups].map(([name, conditions]) => (
            <div key={name}>
              <strong>{name}</strong>
              {conditions.size ? [...conditions].map((text) => <p key={text}>{text}</p>) : <p>Условия уточнит менеджер.</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
