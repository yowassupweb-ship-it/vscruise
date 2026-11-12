export default function Price({value}:{value:number}){
 return <span className="cruise-price"><span>{Math.round(value).toLocaleString("ru-RU")}</span><span className="cruise-price__unit">₽/чел.</span></span>;
}
