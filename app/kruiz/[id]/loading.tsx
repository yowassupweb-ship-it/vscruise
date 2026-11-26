/* Показывается сразу при переходе на страницу круиза, пока сервер ждёт данные Infoflot (1-8 секунд на первом заходе). */
export default function Loading() {
  return (
    /* min-height: настоящая страница в 4-5 раз выше заглушки. Если подвал при загрузке стоит сразу под короткой заглушкой,
       он виден на экране и при приходе страницы «улетает» вниз: это был сдвиг макета (CLS 0,23 при прямом заходе на круиз).
       Высокая заглушка уносит подвал за экран, и сдвиг происходит там, где его не видно. */
    <div className="cp-page" aria-busy="true" aria-live="polite" style={{ minHeight: "220vh" }}>
      <div className="container cp-back"><span className="skel skel--line" style={{ width: 160 }} /></div>
      <div className="container cp-top">
        <div className="cp-top__side"><div className="cp-top__fit">
          <div className="cp-intro">
            <span className="skel skel--line" style={{ width: 180 }} />
            <span className="skel skel--title" />
            <span className="skel skel--title" style={{ width: "70%" }} />
            <span className="skel skel--line" style={{ width: 220 }} />
          </div>
          <div className="cp-summary"><span className="skel skel--line" style={{ width: 200, height: 28 }} /></div>
        </div></div>
        <div className="cp-top__gallery"><div className="skel skel--photo" /></div>
      </div>
      <p className="visually-hidden">Загружаем круиз</p>
    </div>
  );
}
