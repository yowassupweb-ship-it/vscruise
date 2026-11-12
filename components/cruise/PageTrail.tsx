import Link from "next/link";
export default function PageTrail({items}:{items:{label:string;href?:string}[]}){
 return <div className="container page-trail"><nav className="tourpage__crumbs" aria-label="Хлебные крошки"><ol>{items.map((item,i)=><li key={i} aria-current={i===items.length-1?"page":undefined} title={item.label}>{item.href&&i!==items.length-1?<Link href={item.href}>{item.label}</Link>:item.label}</li>)}</ol></nav></div>;
}
