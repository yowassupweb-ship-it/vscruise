"use client";

import Link from "next/link";

import { CONTACTS } from "@/lib/site";

/* Ошибка при показе страницы (упал рендер, Infoflot и каталог недоступны одновременно). Без этого файла человек видит
   голую страницу Next. Стили .nf общие с «не найдено» (подключены в layout). Шапка и подвал остаются, так как
   ошибка ловится внутри layout. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const phone = CONTACTS.phones[0];
  return (
    <section className="nf">
      <div className="container nf__inner">
        <h1 className="nf__title">Страница не открылась</h1>
        <p className="nf__text">
          Что-то пошло не так на нашей стороне. Попробуйте ещё раз или позвоните: <a href={phone.href}>{phone.label}</a>.
        </p>
        <div className="nf__actions">
          <button className="btn" type="button" onClick={reset}>Повторить</button>
          <Link className="btn btn-outline" href="/">На главную</Link>
        </div>
      </div>
    </section>
  );
}
