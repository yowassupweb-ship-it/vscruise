const LAST_LISTING_KEY = "cruise-last-listing";
const SCROLL_KEY = "cruise-listing-scroll";

export function rememberListing(href: string) {
  try {
    sessionStorage.setItem(LAST_LISTING_KEY, href);
  } catch {
    /* Каталог работает и без доступа к хранилищу вкладки. */
  }
}

export function lastListing(): string | null {
  try {
    const href = sessionStorage.getItem(LAST_LISTING_KEY);
    return href && /^\/(?:kruizy|morskie-kruizy|izbrannoe|teplohody|teplohod)(?:[/?]|$)/.test(href) ? href : null;
  } catch {
    return null;
  }
}

export function saveListingScroll(href: string) {
  rememberListing(href);
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ href, top: window.scrollY }));
  } catch {
    /* Браузер может восстановить прокрутку сам при возврате по истории. */
  }
}

export function restoreListingScroll(href: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? "null") as { href: string; top: number } | null;
    if (saved?.href !== href || !Number.isFinite(saved.top)) return;
    sessionStorage.removeItem(SCROLL_KEY);
    window.scrollTo({ top: saved.top, behavior: "instant" });
  } catch {
    /* Без снимка сохраняем обычную прокрутку браузера. */
  }
}
