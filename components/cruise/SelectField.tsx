"use client";
import {useEffect,useId,useRef,useState} from "react";
import {useTablePopover} from "./useTablePopover";
type Option={value:string;label:string};
export default function SelectField({id,name,value,onChange,options,disabled=false,label,table=false}:{id?:string;name?:string;value:string;onChange:(value:string)=>void;options:Option[];disabled?:boolean;label?:string;table?:boolean}){
 const generated=useId(),controlId=id||generated,listId=`${controlId}-options`;
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const menu=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[active,setActive]=useState(0);
 useTablePopover(table&&open,trigger,menu);
 const typed=useRef({text:"",at:0});
 const selected=Math.max(0,options.findIndex(o=>o.value===value));
 const close=(restore=false)=>{setOpen(false);if(restore)trigger.current?.focus()};
 const choose=(index:number)=>{if(options[index])onChange(options[index].value);close(true)};
 const show=()=>{setActive(selected);setOpen(true)};
 useEffect(()=>{const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[]);
 useEffect(()=>{if(open)document.getElementById(`${listId}-${active}`)?.scrollIntoView({block:'nearest'})},[active,open,listId]);
 return <div ref={root} className={`cruise-select${open?' is-open':''}`} onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();close(true);return}
  if(e.key==='Tab'){close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open)show();else setActive(i=>Math.max(0,Math.min(options.length-1,i+(e.key==='ArrowDown'?1:-1))));return}
  if(e.key==='Home'||e.key==='End'){e.preventDefault();setOpen(true);setActive(e.key==='Home'?0:options.length-1);return}
  if((e.key==='Enter'||e.key===' ')&&open){e.preventDefault();choose(active);return}
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){const now=Date.now();typed.current={text:(now-typed.current.at<700?typed.current.text:'')+e.key.toLocaleLowerCase('ru'),at:now};const i=options.findIndex(o=>o.label.toLocaleLowerCase('ru').startsWith(typed.current.text));if(i>=0){e.preventDefault();setOpen(true);setActive(i)}}
 }}>
  {name&&<input type="hidden" name={name} value={value}/>}
  <button id={controlId} ref={trigger} className="cruise-select__trigger" type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" aria-activedescendant={open?`${listId}-${active}`:undefined} disabled={disabled} onClick={()=>open?close():show()}><span>{options[selected]?.label}</span><span className="caret" aria-hidden="true"/></button>
  {open&&<div className={`cruise-select__menu${table?" cat-table__floating":""}`} id={listId} role="listbox" aria-label={label} ref={menu} popover={table?"manual":undefined}>{options.map((option,i)=><button key={option.value} id={`${listId}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={option.value===value} className={`cruise-select__option${i===active?' is-focused':''}`} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}><span>{option.label}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg></button>)}</div>}
 </div>;
}
