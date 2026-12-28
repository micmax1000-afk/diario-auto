export type HomeSectionId="charts"|"reminders"|"fuel"|"costs"|"trends"|"latest";
export interface HomeLayout{order:HomeSectionId[];hidden:HomeSectionId[]}
export const HOME_SECTIONS:HomeSectionId[]=["charts","reminders","fuel","costs","trends","latest"];
export const DEFAULT_HOME_LAYOUT:HomeLayout={order:[...HOME_SECTIONS],hidden:[]};
const KEY="diario-auto-home-layout-v1";
export function normalizeHomeLayout(v:unknown):HomeLayout{
 const o=(v&&typeof v==="object")?v as Partial<HomeLayout>:{};
 const order=[...(Array.isArray(o.order)?o.order.filter((x):x is HomeSectionId=>HOME_SECTIONS.includes(x as HomeSectionId)):[]),...HOME_SECTIONS.filter(x=>!(Array.isArray(o.order)&&o.order.includes(x)))];
 let hidden=Array.isArray(o.hidden)?[...new Set(o.hidden.filter((x):x is HomeSectionId=>HOME_SECTIONS.includes(x as HomeSectionId)))]:[];
 if(hidden.length>=HOME_SECTIONS.length)hidden=hidden.slice(0,HOME_SECTIONS.length-1);
 return{order,hidden};
}
export function loadHomeLayout():HomeLayout{try{return normalizeHomeLayout(JSON.parse(localStorage.getItem(KEY)||"null"))}catch{return{...DEFAULT_HOME_LAYOUT,order:[...HOME_SECTIONS]}}}
export function saveHomeLayout(l:HomeLayout){try{localStorage.setItem(KEY,JSON.stringify(normalizeHomeLayout(l)))}catch{}}
export function moveHomeSection(l:HomeLayout,id:HomeSectionId,dir:-1|1):HomeLayout{const order=[...l.order],i=order.indexOf(id),j=i+dir;if(i<0||j<0||j>=order.length)return l;[order[i],order[j]]=[order[j],order[i]];return{...l,order}}
export function toggleHomeSection(l:HomeLayout,id:HomeSectionId):HomeLayout{
 if(l.hidden.includes(id))return{...l,hidden:l.hidden.filter(x=>x!==id)};
 if(l.hidden.length>=HOME_SECTIONS.length-1)return l;
 return{...l,hidden:[...l.hidden,id]};
}
