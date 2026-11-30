import { COMPANY } from "@/lib/site";

export default function AboutInsurer({ headingLevel }: { headingLevel: 2 | 4 }) {
  const Heading = headingLevel === 2 ? "h2" : "h4";
  const { insurer } = COMPANY;

  return (
    <section className="about__insurance" aria-label="Информация о страховой компании">
      <Heading>Информация о страховой компании</Heading>
      <p><a className="tlink" href={insurer.url} target="_blank" rel="noopener noreferrer">{insurer.name}</a></p>
      <p className="about__insurance-note">ОГРН {insurer.ogrn} · {insurer.address}</p>
      <p><a className="tlink" href={insurer.url} target="_blank" rel="noopener noreferrer">{insurer.site}</a></p>
    </section>
  );
}
