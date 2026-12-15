import { useLayoutEffect, type RefObject } from "react";

/* Горизонтальная прокрутка таблицы обрезает обычные выпадающие блоки. */
export function useTablePopover(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!open || !anchor || !panel || typeof panel.showPopover !== "function") return;

    const scroller = anchor.closest(".cat-table-wrap");
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const table = scroller?.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const visible = rect.bottom > 0 && rect.top < height &&
        rect.right > Math.max(0, table?.left ?? 0) && rect.left < Math.min(width, table?.right ?? width);
      panel.style.visibility = visible ? "" : "hidden";
      if (!visible) return;

      panel.style.removeProperty("--table-popover-height");
      const above = Math.max(0, rect.top);
      const below = Math.max(0, height - rect.bottom);
      const opensBelow = panel.offsetHeight <= below || below >= above;
      panel.style.setProperty("--table-popover-height", `${opensBelow ? below : above}px`);
      panel.style.setProperty("--table-popover-top", `${opensBelow ? rect.bottom : rect.top - panel.offsetHeight}px`);
      panel.style.setProperty("--table-popover-left", `${Math.max(0, Math.min(rect.left, width - panel.offsetWidth))}px`);
    };

    panel.showPopover();
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      if (panel.matches(":popover-open")) panel.hidePopover();
    };
  }, [open, anchorRef, panelRef]);
}
