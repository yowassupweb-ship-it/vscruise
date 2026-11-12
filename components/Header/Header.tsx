"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef } from "react";

import HeaderFav from "@/components/Favorites/HeaderFav";
import { CONTACTS } from "@/lib/site";
import Logo from "./Logo";
import NavTabs, { NavTabsFallback } from "./NavTabs";

/* Хедер перенесён из vs-travel.ru/public/blocks/header.html.

   По решению владельца из него убраны бургер-меню и круизы, а вместе с
   ними — всё, что их обслуживало: выпадающий лист с расписанием,
   свайп для закрытия, затемняющая подложка и диалог подтверждения
   ухода на внешний домен. Осталось три вещи: логотип, лента разделов
   и телефон.

   Разделы сайта переехали в футер — там они и остаются единственным
   местом навигации помимо этой ленты.

   Пилюля с логотипом и разделами и пилюля телефона стоят одной группой
   по центру: хедер — флекс с justify-content:center, распорка слева
   больше не нужна. */

/* Порог, после которого стекло становится прозрачным. Значение из
   оригинала. */
const SCROLL_THRESHOLD = 64;

/* Порог с учётом верхней полосы: страница отступает от верха на
   68 px + высоту полосы, а хедер остаётся сплошным, пока этот отступ не
   уехал под него. Иначе между 64 px и полным отступом под прозрачным
   стеклом виден пустой фон страницы. На телефоне полосы нет (display:none,
   высота 0). */
export function scrollThreshold(): number {
  const topbar = document.querySelector<HTMLElement>(".topbar");
  return SCROLL_THRESHOLD + (topbar?.offsetHeight ?? 0);
}

/* Телефон — линейный значок из набора иконок (phone-line.png, серый);
   на сером стекле хедера выводится белым через CSS (.bar__phone img). */
const PhoneIcon = () => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className="phone-ico" src="/assets/icons/phone-line.png" alt="" width={24} height={24} />
);

export default function Header() {
  const topbarRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const bottomScrollRef = useRef<HTMLDivElement>(null);

  /* ---- Стекло: наверху страницы сплошной цвет, после прокрутки — прозрачное.
     Класс живёт на body, потому что на нём же завязаны правила .glass. ---- */
  useEffect(() => {
    const onScroll = () => {
      const threshold = scrollThreshold();
      document.body.classList.toggle("scrolled", window.scrollY > threshold);
      /* Серая полоса под хедером проявляется В ТАКТ СО СКРОЛЛОМ: от
         прозрачной на пороге до сплошной у самого верха. Раньше она
         всплывала по таймеру (0.15 с) в момент пересечения порога —
         серый прямоугольник выскакивал поверх страницы, пока хедер ещё
         висел отдельной пилюлей. Инлайн-значение перекрывает
         body.scrolled .header-strip в CSS, которое остаётся запасным
         вариантом до монтирования. */
      const strip = stripRef.current;
      if (strip) strip.style.opacity = String(1 - Math.min(1, Math.max(0, window.scrollY / threshold)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ---- Верхняя полоса уезжает вместе со страницей, а хедер подъезжает к
     краю следом: --topbar-offset = max(0, высота полосы − scrollY).
     На телефоне полосы нет, смещение 0 (см. header.css). ---- */
  useEffect(() => {
    const root = document.documentElement;
    const desktop = window.matchMedia("(min-width: 561px)");
    const update = () => {
      const h = desktop.matches ? topbarRef.current?.offsetHeight ?? 0 : 0;
      root.style.setProperty("--topbar-offset", `${Math.max(0, h - window.scrollY)}px`);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    desktop.addEventListener("change", update);
    return () => {
      window.removeEventListener("scroll", update);
      desktop.removeEventListener("change", update);
      root.style.removeProperty("--topbar-offset");
    };
  }, []);

  /* ---- Вертикальное колесо крутит горизонтальную ленту разделов ----
     passive:false обязателен: без него preventDefault не сработает и
     страница поедет вертикально вместо ленты. */
  useEffect(() => {
    const bind = (el: HTMLElement | null) => {
      if (!el) return () => {};
      const onWheel = (e: WheelEvent) => {
        const canScroll = el.scrollWidth > el.clientWidth + 1;
        if (!canScroll || e.deltaY === 0) return;
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    };
    const offTabs = bind(tabsRef.current);
    const offBottom = bind(bottomScrollRef.current);
    return () => {
      offTabs();
      offBottom();
    };
  }, []);

  /* ---- Края лент разделов: затухание только там, где за краем что-то
     есть (is-clip-l / is-clip-r, см. header.css), и активный раздел при
     появлении/смене прокручивается в видимую часть ленты. ---- */
  useEffect(() => {
    const els = [tabsRef.current, bottomScrollRef.current].filter((el): el is HTMLDivElement => Boolean(el));
    const update = (el: HTMLElement) => {
      const max = el.scrollWidth - el.clientWidth;
      el.classList.toggle("is-clip-l", el.scrollLeft > 1);
      el.classList.toggle("is-clip-r", el.scrollLeft < max - 1);
    };
    const reveal = (el: HTMLElement) => {
      const tab = el.querySelector<HTMLElement>(".tab.active");
      if (!tab || el.scrollWidth <= el.clientWidth + 1) return;
      const left = tab.offsetLeft - el.offsetLeft;
      if (left < el.scrollLeft || left + tab.offsetWidth > el.scrollLeft + el.clientWidth) {
        el.scrollLeft = left - (el.clientWidth - tab.offsetWidth) / 2;
      }
      update(el);
    };
    const offs = els.map((el) => {
      const onScroll = () => update(el);
      el.addEventListener("scroll", onScroll, { passive: true });
      const ro = new ResizeObserver(() => update(el));
      ro.observe(el);
      /* Только смена активного раздела (класс у самих .tab или новые
         ссылки). Классы is-clip-* на самой ленте сюда попадать не должны:
         они меняются при каждой прокрутке, и reveal возвращал ленту к
         активному разделу — колесо и свайп переставали листать. */
      const mo = new MutationObserver((records) => {
        if (records.some((r) => r.type === "childList" || r.target !== el)) reveal(el);
      });
      mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
      reveal(el);
      update(el);
      return () => {
        el.removeEventListener("scroll", onScroll);
        ro.disconnect();
        mo.disconnect();
      };
    });
    return () => offs.forEach((off) => off());
  }, []);

  const phone = CONTACTS.phones[0];

  return (
    <>
      {/* Стеклянное преломление (liquid glass): лёгкое смещение фона по мягкому
          шуму. Работает как backdrop-filter:url(#glassDistort) там, где движок
          реально умеет SVG-фильтр в backdrop. */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter
          id="glassDistort"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="turbulence"
            baseFrequency="0.009 0.013"
            numOctaves="2"
            seed="11"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="1.1" result="soft" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="soft"
            scale="22"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      {/* Переключатель сайтов компании — тонкая полоса над хедером, видна
          только на десктопе, пока хедер стоит полосой на всю ширину.
          Активный пункт — текущий сайт (html[data-site], см. header.css). */}
      <div className="topbar" ref={topbarRef}>
        <a className="topbar__item topbar__back" href="https://vs-travel.ru">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
            <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          На основной сайт
        </a>
      </div>

      {/* Полоса под хедером: наверху страницы она сплошная от края до
          края, при прокрутке гаснет. Отдельным слоем, потому что сам
          хедер ограничен по ширине. */}
      <div className="header-strip" ref={stripRef} aria-hidden="true" />

      {/* anim-done стоит сразу: в оригинале класс вешал JS по animationend,
          чтобы над стеклом не осталось предка с transform — иначе WebKit
          теряет backdrop-filter. Здесь въездной анимации нет, поэтому
          дерево над стеклом чистое с самого начала. */}
      <header className="header anim-done">
        <div className="bar-wrap">
          <div className="bar glass">
            <Link className="logo" href="/" aria-label="Вокруг света — на главную">
              <Logo />
            </Link>

            <div className="tabs" role="navigation" aria-label="Разделы круизов" ref={tabsRef}>
              <Suspense fallback={<NavTabsFallback />}>
                <NavTabs />
              </Suspense>
            </div>

            {/* Единый блок на десктопе: телефон внутри пилюли, справа от
                разделов. На телефоне (≤560px) его нет — там остаётся
                отдельная пилюля ниже. */}
            <a className="bar__phone" href={phone.href} aria-label={`Телефон ${phone.label}`}>
              <PhoneIcon />
              <span className="btn-label">{phone.label}</span>
            </a>
            <HeaderFav variant="bar" />
          </div>
        </div>

        {/* Справа (только телефон): избранное и телефон отдела по работе
            с группами. «Личный кабинет» из оригинала не переносим. */}
        <div className="actions right">
          <HeaderFav variant="round" />
          <span className="icon-wrap is-pill">
            <a className="icon-btn glass" href={phone.href} aria-label={`Телефон ${phone.label}`}>
              <PhoneIcon />
              <span className="btn-label">{phone.label}</span>
            </a>
          </span>
        </div>
      </header>

      {/* Нижний бар с разделами — только в мобильной версии.
          Прокрутка вынесена во внутренний слой: в WebKit backdrop-filter и
          overflow:auto на одном элементе несовместимы — скролл-контейнер
          уходит в свой слой и стекло перестаёт видеть фон. */}
      <nav className="bottom-bar" id="bottomBar" aria-label="Разделы круизов на телефоне">
        <div className="bottom-bar__scroll" ref={bottomScrollRef}>
          <Suspense fallback={<NavTabsFallback />}>
            <NavTabs />
          </Suspense>
        </div>
      </nav>
    </>
  );
}
