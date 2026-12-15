import type {Integrity} from "./integrity";
export const recordsKey = 'hypotheses_v1';
type Study = {id:string;datasets?:unknown[];integrity?:Integrity; parentId?:string; forkCount?:number; comments?:unknown[]; replications?:unknown[]};
export function summarize(items:Study[]) {
 return {
   hypotheses:items.length,
   forks:items.filter(p=>p.parentId).length,
   replications:items.reduce((n,p)=>n+(p.replications?.length??0),0),
   comments:items.reduce((n,p)=>n+(p.comments?.length??0),0)
 };
}
export function recount<T extends Study>(items:T[]):T[] {
 const counts=new Map<string,number>();
 for(const p of items) if(p.parentId) counts.set(p.parentId,(counts.get(p.parentId)||0)+1);
 return items.map(p=>({...p,forkCount:counts.get(p.id)||0}));
}
export function observeWorkspace(refresh:()=>void) {
 const listener=(e:StorageEvent)=>{if(!e.key || [recordsKey,'notebooks_v1','collaboration_requests_v1'].includes(e.key))refresh()};
 window.addEventListener('storage',listener);
 window.addEventListener('pageshow',refresh);
 return ()=>{window.removeEventListener('storage',listener);window.removeEventListener('pageshow',refresh)};
}
export function readStudies<T extends Study>():T[]{
 const data=JSON.parse(workspace().getItem(recordsKey)??'[]');
 if(!Array.isArray(data)) throw new Error('Unexpected research data format');
 return recount<T>(data);
}
export function saveRecords<T extends Study>(items:T[]){
 // Never replace an unreadable data set with an empty one.
 const previous=new Map(readStudies<Study>().map(item=>[item.id,item]));
 for(const item of items){
   const stored=previous.get(item.id);
   const archived=stored?.datasets;
   if(archived?.length && JSON.stringify(archived)!==JSON.stringify(item.datasets?.slice(-archived.length))){
     const message="Newer measurements exist. Reload before saving to preserve imported data.";
     alert(message);throw Error(message);
   }
   const old=stored?.integrity;
   if(!old)continue;
   const next=item.integrity;
   if(!next || (old.registration&&JSON.stringify(old.registration)!==JSON.stringify(next.registration)) ||
     JSON.stringify(old.versions)!==JSON.stringify(next.versions.slice(0,old.versions.length)) ||
     JSON.stringify(old.evidence)!==JSON.stringify(next.evidence.slice(0,old.evidence.length))){
     const message="A newer research record exists. Reload before saving to avoid overwriting its history.";
     alert(message);throw Error(message);
   }
 }
 try{workspace().setItem(recordsKey,JSON.stringify(recount(items)))}
 catch(e){alert('Changes could not be saved. Check browser storage and attachment sizes. Your earlier records are unchanged.');throw e}
}
export function sameOutcome(a:string,b:string){
 const normalize=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
 return normalize(a)===normalize(b)
}

// Account data lives only in memory in this tab. Guest data remains device-local.
let activeStore:Storage|undefined;
export function selectWorkspace(store?:Storage){activeStore=store}
export function workspace(){return activeStore??localStorage}
export function memoryWorkspace(initial:Record<string,unknown>,changed:()=>void):Storage{
 const values=new Map(Object.entries(initial).map(([k,v])=>[k,JSON.stringify(v)]));
 return {
 get length(){return values.size},key(i:number){return [...values.keys()][i]??null},
 getItem(k:string){return values.get(k)??null},
 setItem(k:string,v:string){values.set(k,v);changed()},
 removeItem(k:string){values.delete(k);changed()},
 clear(){values.clear();changed()}
 };
}
