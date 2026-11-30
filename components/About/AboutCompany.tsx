"use client";

import { useState } from "react";

import { COMPANY, POLICY_URL } from "@/lib/site";
import AboutIntro from "./AboutIntro";
import AboutInsurer from "./AboutInsurer";

const IcoExternal = () => (
  <svg className="about__ext" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 11 11 5M6 5h5v5" />
  </svg>
);

const IcoCopy = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.8" />
    <path d="M10.5 3.2A1.8 1.8 0 0 0 8.8 2H4a2 2 0 0 0-2 2v4.8c0 .8.5 1.5 1.2 1.7" />
  </svg>
);

const IcoCheck = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5 6.5 12 13 4.5" />
  </svg>
);

export default function AboutCompany() {
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(COMPANY.edo.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Буфер недоступен — идентификатор и так виден целиком и выделяется */
    }
  };

  return (
    <section className="sec" id="o-kompanii" aria-labelledby="home-about-title">
      <div className="container">
        <h2 id="home-about-title">О нас</h2>
        <div>
          <AboutIntro />
          <div className="about__cols">
            <section className="panel about__col" aria-labelledby="about-info">
              <h3 id="about-info">Информация</h3>
              <p className="about__legal-name">{COMPANY.fullLegalName}</p>
              <dl className="about__dl">
                <div>
                  <dt>Реестр туроператоров</dt>
                  <dd><a className="tlink about__link" href={COMPANY.rtoUrl} target="_blank" rel="noopener noreferrer">{COMPANY.rto}<IcoExternal /></a></dd>
                </div>
                <div>
                  <dt>Реестр турагентств</dt>
                  <dd><a className="tlink about__link" href={COMPANY.rtoUrl} target="_blank" rel="noopener noreferrer">{COMPANY.rta}<IcoExternal /></a></dd>
                </div>
              </dl>
              <dl className="about__dl">
                <div><dt>Юридический адрес</dt><dd>{COMPANY.legalAddress}</dd></div>
              </dl>
              <dl className="about__dl about__codes">
                <div><dt>ИНН</dt><dd>{COMPANY.inn}</dd></div>
                <div><dt>ОГРН</dt><dd>{COMPANY.ogrn}</dd></div>
                <div><dt>КПП</dt><dd>{COMPANY.kpp}</dd></div>
              </dl>
            </section>

            <section className="panel about__col" aria-labelledby="about-docs">
              <h3 id="about-docs">Документы</h3>
              <div className="about__edo">
                <h4>Электронный документооборот</h4>
                <dl className="about__dl">
                  <div><dt>Система ЭДО</dt><dd>{COMPANY.edo.provider}</dd></div>
                  <div><dt>Идентификатор в системе</dt><dd className="about__id">{COMPANY.edo.id}</dd></div>
                </dl>
                <button className="about__copy" type="button" onClick={copyId} aria-live="polite">
                  {copied ? <IcoCheck /> : <IcoCopy />}
                  {copied ? "Идентификатор скопирован" : "Скопировать идентификатор"}
                </button>
              </div>
              <a className="tlink about__link" href={POLICY_URL} target="_blank" rel="noopener">
                Политика конфиденциальности
                <IcoExternal />
              </a>
              <AboutInsurer headingLevel={4} />
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
