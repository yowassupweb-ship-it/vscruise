import Image from "next/image";
import { CONTACTS } from "@/lib/site";
import "./contacts.css";

export default function OfficeContacts({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <div className="office-contacts">
      <div className="office-contacts__locations">
        {CONTACTS.offices.map((office, index) => {
          const [city, venue] = office.name.split(", ");
          const titleId = `office-${index}`;
          return (
            <section className="panel office-contacts__office" key={office.name} aria-labelledby={titleId}>
              <header className="office-contacts__heading">
                <Heading className="office-contacts__title" id={titleId}>{city}</Heading>
                <p>{venue}</p>
              </header>
              <address className="office-contacts__address">
                <p>{office.address}</p>
                {office.metro && <p className="office-contacts__muted">{office.metro}</p>}
              </address>
              <div className="office-contacts__details">
                <div>
                  <p className="office-contacts__label">Телефоны</p>
                  <ul className="office-contacts__phones">
                    {office.phones.map((phone, i) => (
                      <li key={phone}>
                        <a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a>
                        {office.phoneNotes[i] && <small>{office.phoneNotes[i]}</small>}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="office-contacts__label">График работы</p>
                  <ul className="office-contacts__hours">
                    {office.hours.map((hours) => {
                      const [day, time] = hours.split(/ (?=\d)/);
                      return <li key={hours}>{day}{time && <> <strong>{time}</strong></>}</li>;
                    })}
                  </ul>
                </div>
              </div>
              <div className="office-contacts__map-preview">
                <div className="office-map">
                  <Image src={office.mapImage} alt={`Расположение офиса «Вокруг света» на карте: ${office.name}`} fill
                    sizes="(max-width: 759px) 88vw, (max-width: 1180px) 44vw, 500px" />
                  <span className="office-map__credit">© Яндекс Карты</span>
                </div>
                <a className="office-contacts__map tlink" href={office.mapUrl} target="_blank" rel="noopener noreferrer">
                  Открыть на карте<span className="visually-hidden">, {office.name} (в новой вкладке)</span>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" /></svg>
                </a>
              </div>
            </section>
          );
        })}
      </div>
      <div className="office-contacts__footer">
        {CONTACTS.offices.filter((office) => office.accessNote).map((office) => (
          <p className="office-contacts__notice" key={office.name}>{office.accessNote}</p>
        ))}
        <div className="office-contacts__mail">
          <p>Подбор и бронирование круизов</p>
          <a className="tlink" href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a>
        </div>
      </div>
    </div>
  );
}
