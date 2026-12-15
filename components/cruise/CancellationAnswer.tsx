import { CANCELLATION_EMAIL, CANCELLATION_FAQ } from "@/lib/cruises/content";

export default function CancellationAnswer() {
  return (
    <>
      {CANCELLATION_FAQ.a.map((paragraph) => {
        const [before, after] = paragraph.split(CANCELLATION_EMAIL);
        return <p key={paragraph}>{before}{after !== undefined && <a className="link" href={`mailto:${CANCELLATION_EMAIL}`}>{CANCELLATION_EMAIL}</a>}{after}</p>;
      })}
    </>
  );
}
