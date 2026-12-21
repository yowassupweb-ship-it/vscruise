"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/basePath";

import { POLICY_URL } from "@/lib/site";

/* Плашка согласия на cookies — показывается один раз и запоминается
   локально (localStorage), не cookie и не сервер: согласия на сам факт
   использования cookies технически незачем спрашивать через ещё одну
   cookie, а серверное хранение здесь избыточно — это чисто клиентская
   отметка «уже показывали». Первый рендер серверный (SSR) всегда без
   плашки (localStorage на сервере недоступен) — проверяем и показываем
   только после монтирования на клиенте, поэтому баннер появляется на
   долю секунды позже первого кадра, а не мигает при гидратации. */

const STORAGE_KEY = "cookie-consent";

/* Печенька — буквальная иллюстрация к тексту (тульский пряник), не
   line-icon в стиле currentColor, как остальные иконки сайта:
   единственное место, где уместна дословная, чуть игривая метафора. */
const IcoCookie = () => (
  <Image
    className="cookie-consent__icon"
    src={withBasePath("/assets/icons/cookies.png")}
    alt=""
    width={96}
    height={96}
    aria-hidden="true"
  />
);

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== "accepted") setVisible(true);
    } catch {
      /* localStorage недоступен (приватный режим и т.п.) — молча не
         показываем плашку повторно на каждой странице сессии. */
    }
  }, []);

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "accepted");
    } catch {
      /* Недоступен — просто закроется до конца сессии, не страшно */
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="cookie-consent" role="dialog" aria-label="Согласие на использование cookies">
      <div className="cookie-consent__row">
        <IcoCookie />
        <p className="cookie-consent__text">
          Мы используем файлы cookie для корректной работы сайта. Продолжая просмотр страниц сайта, вы
          соглашаетесь с использованием файлов cookie, а также с обработкой ваших персональных данных в
          соответствии с{" "}
          <a href={POLICY_URL} target="_blank" rel="noopener">
            Политикой конфиденциальности
          </a>{" "}
          и{" "}
          <Link href="/soglasie-cookies" target="_blank">
            Согласием на автоматизированную обработку данных
          </Link>
          .
        </p>
      </div>
      <button className="btn cookie-consent__btn" type="button" onClick={accept}>
        Понятно
      </button>
    </div>
  );
}
