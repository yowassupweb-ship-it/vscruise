import Link from "next/link";

import { STATIC_LANDINGS } from "@/lib/cruises/landings";
import { COMPANY, CONTACTS, MENU_LINKS, NAV, POLICY_URL } from "@/lib/site";
import Logo from "../Header/Logo";

/* Футер по дизайн-системе (docs/design-system.html, «Подвал»): фирменный
   серый, четыре колонки — бренд, разделы каталога, страницы компании и
   связь. На телефоне колонки встают одна под другой.

   Разделы каталога те же, что в шапке (NAV), ссылки компании — из
   MENU_LINKS: футер остаётся единственным местом, где видны обе группы. */

export default function Footer() {
  return (
    <footer className="foot" id="contacts">
      <div className="container foot__grid">
        <div className="foot__brand">
          <Link className="foot__logo" href="/" aria-label="Вокруг света — на главную">
            <Logo />
          </Link>
          <p>Речные круизы с {COMPANY.since} года: подбор, бронирование и сопровождение.</p>
        </div>

        <nav className="foot__col" aria-label="Круизы">
          <p className="foot__title">Круизы</p>
          {NAV.map((item) => (
            <Link key={item.label} href={item.href}>
              {item.label}
            </Link>
          ))}
          {/* Остальные разделы каталога — ссылки с каждой страницы сайта. */}
          {STATIC_LANDINGS.filter((l) => !NAV.some((n) => n.href === l.path)).map((l) => (
            <Link key={l.path} href={l.path}>
              {l.h1}
            </Link>
          ))}
        </nav>

        <nav className="foot__col" aria-label="Компания">
          <p className="foot__title">Компания</p>
          {MENU_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>

        <address className="foot__col">
          <p className="foot__title">Связаться</p>
          {/* Один телефон — тот же, что в шапке (CONTACTS.phones[0]); остальные
             номера — в окне «Контакты». */}
          <a href={CONTACTS.phones[0].href} className="foot__phone">
            {CONTACTS.phones[0].label}
          </a>
          <a href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a>
          {/* Адрес — ссылкой на Яндекс Карты (поиск по адресу). */}
          <a
            className="foot__addr"
            href={`https://yandex.ru/maps/?text=${encodeURIComponent("Москва, Авиамоторная улица, 12")}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${CONTACTS.address} — открыть на Яндекс Картах`}
          >
            {CONTACTS.address}
          </a>
        </address>
      </div>

      {/* Самый низ: реквизиты и копирайт. */}
      <div className="container foot__bottom">
        <span>
          {COMPANY.rto} · ИНН {COMPANY.inn}
        </span>
        {/* Политика конфиденциальности (PDF) — по ТЗ в подвале и в блоке «О фирме». */}
        <a className="foot__policy" href={POLICY_URL} target="_blank" rel="noopener">
          Политика конфиденциальности
        </a>
        <span>
          © {COMPANY.since}–{new Date().getFullYear()} {COMPANY.legalName}
        </span>
      </div>
    </footer>
  );
}
