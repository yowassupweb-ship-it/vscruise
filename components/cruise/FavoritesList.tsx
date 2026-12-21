"use client";

import Link from "next/link";
import { withBasePath } from "@/lib/basePath";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";

import { addFavorites, clearFavorites, favoritesShareUrl, parseIdsParam, useFavorites } from "@/lib/favorites";
import { loadCatalog } from "@/lib/lightspeed/catalogClient";
import { openShareModal } from "@/lib/shareModal";
import { plural } from "@/lib/cruises/format";
import { rememberListing, restoreListingScroll, saveListingScroll } from "@/lib/cruises/listingReturn";
import CruiseCard, { type CardItem } from "./CruiseCard";

const noopSubscribe = () => () => {};

export default function FavoritesList() {
  const router = useRouter();
  const params = useSearchParams();
  const sharedIds = useMemo(() => parseIdsParam(params.get("ids")), [params]);
  const shared = sharedIds.length > 0;
  const favorites = useFavorites();
  const ids = shared ? sharedIds : favorites;
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>> | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const needCatalog = hydrated && ids.length > 0;
  const href = `/izbrannoe${shared ? `?ids=${sharedIds.join(",")}` : ""}`;

  useEffect(() => rememberListing(href), [href]);
  useEffect(() => {
    if (!needCatalog) return;
    let live = true;
    loadCatalog().then(
      (loaded) => { if (live) setCatalog(loaded); },
      () => { if (live) setCatalog(null); },
    );
    return () => { live = false; };
  }, [needCatalog, attempt]);

  const loading = !hydrated || (needCatalog && catalog === undefined);
  const rows = useMemo(() => ids.flatMap((id) => {
    const item = catalog?.get(Number(id)) as CardItem | null | undefined;
    return item ? [item] : [];
  }), [catalog, ids]);
  const availableIds = rows.map(({ id }) => String(id));
  const allSaved = availableIds.every((id) => favorites.includes(id));
  useLayoutEffect(() => { if (!loading) restoreListingScroll(href); }, [href, loading]);

  return (
    <section className="favpage" id="results">
      <div className="container">
        <button type="button" className="page-back" onClick={() => {
          const nav = (window as Window & { navigation?: { canGoBack: boolean } }).navigation;
          const sameSiteReferrer = document.referrer.startsWith(`${location.origin}/`);
          if (nav ? nav.canGoBack : sameSiteReferrer && window.history.length > 1) router.back();
          else router.push("/kruizy");
        }}>
          <svg viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16.5 7h-13M7.5 1.5 1.5 7l6 5.5" />
          </svg>
          Назад
        </button>
        <h1 className="favpage__title">{shared ? "Подборка круизов" : "Избранное"}</h1>
        {shared && <p className="favpage__lead">Этой подборкой с вами поделились.</p>}
        {rows.length > 0 && (
          <div className="favpage__actions">
            <span className="favpage__count">{rows.length} {plural(rows.length, "круиз", "круиза", "круизов")}</span>
            {shared ? (
              <>
                <button type="button" className="favpage__act favpage__act--accent" disabled={allSaved} onClick={() => addFavorites(availableIds)}>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
                  {allSaved ? "Все уже в избранном" : "Добавить в моё избранное"}
                </button>
                <Link className="favpage__act" href="/izbrannoe">Моё избранное</Link>
              </>
            ) : (
              <>
                <button type="button" className="favpage__act" onClick={() => openShareModal({
                  url: favoritesShareUrl(availableIds), title: "Подборка круизов «Вокруг света»",
                })}>
                  <img src={withBasePath("/assets/icons/share-3d.png")} alt="" width={20} height={20} />
                  Поделиться
                </button>
                <button type="button" className="favpage__act favpage__act--danger" onClick={() => {
                  if (window.confirm("Очистить избранное?")) clearFavorites();
                }}>
                  <img src={withBasePath("/assets/icons/reset.png")} alt="" width={12} height={12} />
                  Очистить все
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="favpage__list" aria-busy={loading}
        onClickCapture={(event) => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
          if (event.target instanceof Element && event.target.closest('a[href^="/kruiz/"]')) saveListingScroll(href);
        }}>
        {loading ? Array.from({ length: 3 }, (_, index) => <div key={index} className="favpage__skeleton" aria-hidden="true" />) :
          needCatalog && !catalog ? (
            <div className="favpage__notice favpage__empty" role="status">
              <p>Не удалось загрузить избранное.</p>
              <button type="button" className="btn btn-outline" onClick={() => { setCatalog(undefined); setAttempt((value) => value + 1); }}>Повторить</button>
            </div>
          ) : rows.length === 0 ? (
            <div className="favpage__notice favpage__empty">
              {shared ? "Круизы из этой подборки больше не продаются." : (
                <>
                  <img className="favpage__empty-img" src={withBasePath("/assets/icons/big-heart.png")} alt="" width={200} height={175} />
                  <strong className="favpage__empty-title">Здесь пока пусто</strong>
                  <span className="favpage__empty-text">Отмечайте понравившиеся круизы сердечком на фото — они сохранятся в этом браузере. Подборкой можно поделиться одной ссылкой.</span>
                </>
              )}
              <Link className="btn" href="/kruizy">Перейти в каталог</Link>
            </div>
          ) : rows.map((item, index) => <CruiseCard item={item} photo={item.ship?.photo} priority={index < 3} key={item.id} />)}
      </div>

    </section>
  );
}
