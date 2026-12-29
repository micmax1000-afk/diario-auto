export type HomeSectionId="charts"|"reminders"|"fuel"|"costs"|"trends"|"latest"|"stations"|"obd"|"garage"|"utilities"|"settings"|"share"|"rate";
export interface HomeLayout{order:HomeSectionId[];hidden:HomeSectionId[]}
export const HOME_CORE_SECTIONS:HomeSectionId[]=["charts","reminders","fuel","costs","trends","latest"];
export const HOME_SHORTCUT_SECTIONS:HomeSectionId[]=["stations","obd","garage","utilities","settings","share","rate"];
export const HOME_SECTIONS:HomeSectionId[]=[...HOME_CORE_SECTIONS,...HOME_SHORTCUT_SECTIONS];
export const DEFAULT_HOME_LAYOUT:HomeLayout={order:[...HOME_SECTIONS],hidden:[...HOME_SHORTCUT_SECTIONS]};
const KEY="diario-auto-home-layout-v1";
export function normalizeHomeLayout(v:unknown):HomeLayout{
 const o=(v&&typeof v==="object")?v as Partial<HomeLayout>:{};
 const provided=Array.isArray(o.order)?o.order.filter((x):x is HomeSectionId=>HOME_SECTIONS.includes(x as HomeSectionId)):[];
 const order=[...new Set(provided),...HOME_SECTIONS.filter(x=>!provided.includes(x))];
 let hidden=Array.isArray(o.hidden)?[...new Set(o.hidden.filter((x):x is HomeSectionId=>HOME_SECTIONS.includes(x as HomeSectionId)))]:[...HOME_SHORTCUT_SECTIONS];
 // Layout salvato prima delle scorciatoie: quelle nuove partono nascoste.
 for(const id of HOME_SHORTCUT_SECTIONS) if(!provided.includes(id)&&!hidden.includes(id))hidden.push(id);
 if(hidden.length>=HOME_SECTIONS.length)hidden=hidden.slice(0,HOME_SECTIONS.length-1);
 return{order,hidden};
}
export function loadHomeLayout():HomeLayout{try{return normalizeHomeLayout(JSON.parse(localStorage.getItem(KEY)||"null"))}catch{return{order:[...HOME_SECTIONS],hidden:[...HOME_SHORTCUT_SECTIONS]}}}
export function saveHomeLayout(l:HomeLayout){try{localStorage.setItem(KEY,JSON.stringify(normalizeHomeLayout(l)))}catch{}}
export function moveHomeSection(l:HomeLayout,id:HomeSectionId,dir:-1|1):HomeLayout{const order=[...l.order],i=order.indexOf(id),j=i+dir;if(i<0||j<0||j>=order.length)return l;[order[i],order[j]]=[order[j],order[i]];return{...l,order}}
export function moveHomeSectionTo(l:HomeLayout,id:HomeSectionId,target:number):HomeLayout{
 const order=[...l.order],i=order.indexOf(id);if(i<0)return l;
 const j=Math.max(0,Math.min(order.length-1,target));if(i===j)return l;
 order.splice(i,1);order.splice(j,0,id);return{...l,order};
}
// Il segnale di apertura Personalizza va consumato una sola volta: se resta
// >0, al rimontaggio della Home (cambio scheda) il pannello si riapre da solo
// anche dopo Fatto. Solo il layout è persistito, mai lo stato aperto.
export function shouldOpenHomeCustomize(signal:number):boolean{return signal>0}
export function consumeHomeCustomizeSignal():number{return 0}
export function toggleHomeSection(l:HomeLayout,id:HomeSectionId):HomeLayout{
 if(l.hidden.includes(id))return{...l,hidden:l.hidden.filter(x=>x!==id)};
 if(l.hidden.length>=HOME_SECTIONS.length-1)return l;
 return{...l,hidden:[...l.hidden,id]};
}
