"use client";
import {useRef,useState} from "react";
import {submitLead} from "@/lib/submitLead";
import {POLICY_URL} from "@/lib/site";

export default function SeaCruiseRequest(){
 const [sending,setSending]=useState(false),[done,setDone]=useState(false),[error,setError]=useState("");
 const busy=useRef(false);
 if(done)return <div className="sea-request__success" role="status"><h2>Запрос сохранён</h2><p>Параметры путешествия приняты. Бронирование и стоимость требуют отдельного подтверждения.</p><button type="button" className="btn btn-outline" onClick={()=>setDone(false)}>Ещё один запрос</button></div>;
 return <form className="sea-request" id="sea-request" aria-label="Подбор морского круиза" aria-busy={sending} onSubmit={async e=>{
  e.preventDefault();if(busy.current)return;busy.current=true;setSending(true);setError("");const f=new FormData(e.currentTarget);
  try{await submitLead({kind:"custom",source:"sea-cruise-selection",consent:f.get("consent")==="on",website:String(f.get("website")||""),fields:{name:String(f.get("name")||""),phone:String(f.get("phone")||""),where:String(f.get("where")||""),date:String(f.get("date")||""),count:String(f.get("count")||""),comment:["Морской круиз",f.get("budget")?`Бюджет: ${f.get("budget")}`:"",String(f.get("comment")||"")].filter(Boolean).join("\n")}});setDone(true);}catch(err){setError(err instanceof Error?err.message:"Не удалось сохранить запрос. Попробуйте ещё раз.");}finally{busy.current=false;setSending(false);}
 }}>
  <h2>Параметры путешествия</h2>
  <input className="visually-hidden" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"/>
  <label className="field"><span className="field__label">Куда хотите отправиться</span><input className="inp" name="where" placeholder="Регион, страна или порт" autoComplete="off"/></label>
  <div className="sea-request__row"><label className="field"><span className="field__label">Когда</span><input className="inp" name="date" placeholder="Месяц или удобные даты"/></label><label className="field"><span className="field__label">Сколько человек</span><input className="inp" name="count" placeholder="Взрослые и дети"/></label></div>
  <label className="field"><span className="field__label">Бюджет на путешествие</span><input className="inp" name="budget" placeholder="Укажите сумму и валюту, если определились"/></label>
  <label className="field"><span className="field__label">Пожелания</span><textarea className="inp" name="comment" rows={3} placeholder="Лайнер, каюта, длительность или ссылка на выбранный круиз"/></label>
  <div className="sea-request__row"><label className="field"><span className="field__label">Имя</span><input className="inp" name="name" required autoComplete="name"/></label><label className="field"><span className="field__label">Телефон</span><input className="inp" name="phone" type="tel" required autoComplete="tel" placeholder="+7 (___) ___-__-__"/></label></div>
  <label className="consent"><input type="checkbox" name="consent" required/><span>Согласен на обработку персональных данных (<a href={POLICY_URL} target="_blank" rel="noopener">политика</a>)</span></label>
  {error&&<p className="field__err" role="alert">{error}</p>}
  <button className="btn btn-lg" type="submit" disabled={sending}>{sending?"Сохраняем запрос…":"Отправить запрос на подбор"}</button>
  <p className="sea-request__note">Запрос на подбор не является бронированием.</p>
 </form>;
}
