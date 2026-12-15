import type { Metadata } from "next";
import PageTrail from "@/components/cruise/PageTrail";
import { COMPANY, POLICY_URL, SITE_URL } from "@/lib/site";

const TITLE = "Согласие на автоматизированную обработку данных";
const HOST = new URL(SITE_URL).host;

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Вокруг света` },
  description: "Согласие на обработку файлов cookie и сведений о действиях пользователя на сайте, в том числе Яндекс.Метрикой.",
  alternates: { canonical: "/soglasie-cookies" },
};

export default function CookieConsentPage() {
  return (
    <>
      <article className="container prose-page">
        <h1>{TITLE}</h1>
        <p>
          Продолжая работу на сайте {HOST} (далее – «Сайт»), я выражаю свое согласие Обществу с ограниченной
          ответственностью Туристическая фирма «Вокруг света», ИНН {COMPANY.inn}, юридический адрес:{" "}
          {COMPANY.legalAddress}, на автоматизированную обработку моих данных (файлы cookie, сведения о действиях
          пользователя на Сайте, дата и время сессии, IP-адрес, данные устройства, с которого осуществляется
          просмотр Сайта), в т.ч. с использованием метрических программ Яндекс.Метрика.
        </p>
        <p>
          Обработка данных осуществляется в целях улучшения работы Сайта, хранения информации о пользователе и его
          взаимодействии с Сайтом, что позволяет обеспечить функциональность Сайта, в том числе в части
          осуществления покупок онлайн.
        </p>
        <p>
          Порядок обработки персональных данных — в{" "}
          <a href={POLICY_URL} target="_blank" rel="noopener">Политике конфиденциальности</a>.
        </p>
      </article>
      <PageTrail items={[{ label: "Главная", href: "/" }, { label: TITLE }]} />
    </>
  );
}
