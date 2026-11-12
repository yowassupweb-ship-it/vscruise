/* Последний список туров, который человек смотрел в этой вкладке:
   каталог или посадочная с фильтрами (Results.tsx), избранное
   (FavoritesPage.tsx). Нужен кнопке «К списку туров» на странице тура
   (TourDetail.tsx), когда в истории вкладки списка нет: тур открыт по
   ссылке, или браузер не умеет Navigation API. */

const KEY = "vs-last-listing";

export function rememberListing(url: string) {
  try {
    sessionStorage.setItem(KEY, url);
  } catch {
    /* приватный режим — вернёмся в каталог */
  }
}

export function lastListing(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
