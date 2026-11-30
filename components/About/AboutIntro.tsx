import Logo from "@/components/Header/Logo";
import PhotoTile from "@/components/cruise/PhotoTile";
import { MAIN_SITE_URL } from "@/lib/site";
import "./about.css";

const directions = [
  { title: "Речные круизы", sub: "По России", href: "/kruizy", photo: "/assets/ships/ea830393d6bb.jpg" },
  { title: "Морские круизы", sub: "По России и зарубежью", href: "/morskie-kruizy", photo: "/assets/ships/2bb9a012f313.jpg" },
  { title: "Однодневные экскурсии", href: `${MAIN_SITE_URL}/odnodnevnye/`, photo: "/assets/img/about-excursions.webp" },
  { title: "Туры от 2-х дней", sub: "По России и зарубежью", href: `${MAIN_SITE_URL}/podbor-tura/`, photo: "/assets/img/about-tours.webp" },
];

export default function AboutIntro() {
  return (
    <div className="about-intro">
      <div className="about-intro__overview">
        <div className="about-intro__brand">
          <Logo />
          <p className="about-intro__tagline">Путешествуем с 1995 года</p>
          <a className="about-intro__site" href={`${MAIN_SITE_URL}/`} aria-label="Основной сайт «Вокруг света», vs-travel.ru">
            vs-travel.ru
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M6 4h6v6" /></svg>
          </a>
        </div>
        <div className="about-intro__description">
          <p className="about-intro__lead"><strong>Туристическая фирма «Вокруг света» – ведущий федеральный туроператор России по экскурсионному туризму.</strong></p>
          <p className="about-intro__audience">Предлагаем туры для индивидуальных туристов и корпоративных групп.</p>
        </div>
      </div>
      <nav className="about-intro__directions" aria-label="Основные направления деятельности">
        <p className="about-intro__directions-title" aria-hidden="true">Основные направления деятельности</p>
        <ul>
          {directions.map((direction) => (
            <li key={direction.href}>
              <PhotoTile {...direction} sizes="(max-width: 540px) 90vw, (max-width: 1080px) 45vw, 350px" />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
