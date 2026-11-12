"use client";

import { useRef, useState } from "react";

import { submitLead } from "@/lib/submitLead";
import { POLICY_URL } from "@/lib/site";
import SelectField from "./SelectField";

/* Заявка на круиз: имя, телефон, пожелания, согласие на обработку ПД. Уходит на /api/leads. */
export default function LeadForm({ cruiseId, cruise, cabins }: { cruiseId: number; cruise: string; cabins: string[] }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [cabin,setCabin]=useState("");
  const sending = useRef(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const f = new FormData(e.currentTarget);
    setError("");
    setState("sending");
    try {
      await submitLead({
        kind: "cruise",
        source: "cruise-page",
        consent: f.get("consent") === "on",
        website: String(f.get("website") || ""),
        fields: {
          name: String(f.get("name") || ""),
          phone: String(f.get("phone") || ""),
          cabin: String(f.get("cabin") || ""),
          adults: String(f.get("adults") || ""),
          children: String(f.get("children") || ""),
          comment: String(f.get("comment") || ""),
          cruiseId: String(cruiseId),
          cruise,
        },
      });
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отправить заявку");
      setState("idle");
    } finally {
      sending.current = false;
    }
  }

  if (state === "done") {
    return <p className="lead-form__ok" role="status">Заявка сохранена. Каюта и окончательная стоимость требуют подтверждения.</p>;
  }

  return (
    <form className="lead-form" onSubmit={onSubmit} aria-busy={state === "sending"} aria-describedby={error ? "lf-error" : undefined}>
      <input className="visually-hidden" tabIndex={-1} autoComplete="off" name="website" aria-hidden="true" />
      <div className="field">
        <label className="field__label" htmlFor="lf-name">
          Имя
        </label>
        <input id="lf-name" className="inp" name="name" required autoComplete="name" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="lf-phone">
          Телефон
        </label>
        <input id="lf-phone" className="inp" name="phone" type="tel" required autoComplete="tel" placeholder="+7 (___) ___-__-__" inputMode="tel" />
      </div>
      {cabins.length > 0 && (
        <div className="field">
          <label className="field__label" htmlFor="lf-cabin">
            Категория каюты
          </label>
          <SelectField id="lf-cabin" label="Категория каюты" name="cabin" value={cabin} onChange={setCabin} options={[{value:"",label:"Подберите мне"},...cabins.map(c=>({value:c,label:c}))]}/>
        </div>
      )}
      <div className="cat-row">
        <div className="field">
          <label className="field__label" htmlFor="lf-ad">
            Взрослых
          </label>
          <input id="lf-ad" className="inp" name="adults" type="number" min={1} max={20} defaultValue={2} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="lf-ch">
            Детей
          </label>
          <input id="lf-ch" className="inp" name="children" type="number" min={0} max={20} defaultValue={0} />
        </div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="lf-c">
          Комментарий
        </label>
        <textarea id="lf-c" className="inp" name="comment" rows={2} />
      </div>
      <label className="consent">
        <input type="checkbox" name="consent" required /><span>Согласен на обработку персональных данных (
        <a href={POLICY_URL} target="_blank" rel="noopener">
          политика
        </a>
        )</span>
      </label>
      {error && (
        <p id="lf-error" className="field__err" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-lg" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Отправляем…" : "Оставить заявку"}
      </button>
    </form>
  );
}
