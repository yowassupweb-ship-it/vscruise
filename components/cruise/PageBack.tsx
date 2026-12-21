"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import { lastListing } from "@/lib/cruises/listingReturn";
import { BASE_PATH } from "@/lib/basePath";
type Entry={key:string;url?:string;index:number};
export default function PageBack({listing=false}:{listing?:boolean}){
 const router=useRouter();
 return <Link className="page-back" href={listing?"/kruizy":"/"} onClick={e=>{
  if(!listing||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const nav=(window as unknown as {navigation?:{entries:()=>Entry[];currentEntry:Entry;traverseTo:(key:string)=>void}}).navigation;
  if(nav?.entries&&nav.currentEntry){const entries=nav.entries();for(let i=nav.currentEntry.index-1;i>=0;i--){const url=new URL(entries[i].url||"",location.href);if(url.origin!==location.origin)continue;const p=BASE_PATH&&url.pathname.startsWith(BASE_PATH)?url.pathname.slice(BASE_PATH.length):url.pathname;if(/^\/(?:kruizy|morskie-kruizy|izbrannoe|teplohody|teplohod)(?:\/|$)/.test(p)){nav.traverseTo(entries[i].key);return;}}}
  router.push(lastListing() ?? "/kruizy");
 }}><svg viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16.5 7h-13M7.5 1.5 1.5 7l6 5.5"/></svg>{listing?"К списку круизов":"Назад на главную"}</Link>;
}
