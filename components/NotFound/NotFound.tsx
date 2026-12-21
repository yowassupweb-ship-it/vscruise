import Link from "next/link";
import { withBasePath } from "@/lib/basePath";

/* Страница «не найдено» — общая для сайта (app/not-found.tsx) и для тура
   (app/tour/[id]/not-found.tsx). Картинка — public/assets/icons/404.png.
   Куда идти дальше — основная кнопка (каталог), запасная (главная) и
   ссылки на разделы шапки: человек не упирается в тупик. */

type Props = {
  title?: string;
  text?: string;
};

const SECTIONS = [
  { label: "Речные круизы", href: "/kruizy" },
  { label: "Морские круизы", href: "/morskie-kruizy" },
  { label: "Круизные суда", href: "/teplohody" },
];

export default function NotFound({
  title = "Такой страницы нет",
  text = "Возможно, адрес изменился или страницу убрали. Начните с каталога или главной.",
}: Props) {
  return (
    <section className="nf">
      <div className="container nf__inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {/* lazy: без него React добавляет <link rel="preload"> на эту картинку
            в каждую страницу сайта (not-found лежит в дереве layout) — 130 КБ
            на главной, которые мешают загрузке фото героя. */}
        <img className="nf__img" src={withBasePath("/assets/icons/404.png")} alt="404" width={800} height={400} loading="lazy" />
        <h1 className="nf__title">{title}</h1>
        <p className="nf__text">{text}</p>
        <div className="nf__actions">
          <Link className="btn" href="/kruizy">
            Все туры
          </Link>
          <Link className="btn btn-outline" href="/">
            На главную
          </Link>
        </div>
        <nav className="nf__links" aria-label="Разделы">
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href}>
              {s.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
