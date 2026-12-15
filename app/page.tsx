"use client";
import {summarize,observeWorkspace,readStudies} from "./workspace";
import Link from 'next/link';
import {useEffect,useState,useRef} from 'react';
import {Search,ArrowRight,ChevronRight,FileText,GitFork,Repeat2,MessageSquare,Stethoscope,ListChecks,Orbit,Brain,CodeXml,X,Plus,BookOpen} from 'lucide-react';
import {examples} from './examples';
type Paper={id:string,title:string,claim:string,method:string,owner?:string,createdAt:string,isPrivate?:boolean,parentId?:string,comments?:unknown[],replications?:unknown[]};
export default function Home(){
 const [items,set]=useState<Paper[]>([]),[mine,select]=useState(false),[q,query]=useState(''),[index,open]=useState(0);
 const modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   function load(){
     try{return readStudies<Paper>().filter(h=>!h.isPrivate).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))}
     catch{return []}
   }
   const data=load();set(data);select(data.length>0);
   return observeWorkspace(()=>set(load()));
 },[]);
 const summary=summarize(items);
 const match=(p:typeof examples[number]|Paper)=>[p.title,p.claim,p.method,'field' in p?p.field:p.owner].join(' ').toLowerCase().includes(q.toLowerCase().trim());
 const list=mine?items.filter(match):examples.filter(match);
 const sample=examples[index];
 return <main className="home">
 <section className="hero"><div className="frame">
 <h1>Research workspace</h1><p>Develop hypotheses, document methods, and track replication.</p>
 <form className="find" onSubmit={e=>{e.preventDefault();document.getElementById('library')?.scrollIntoView({behavior:'smooth'})}}>
 <Search size={20}/><input aria-label="Search hypotheses" type="search" value={q} onChange={e=>query(e.target.value)} placeholder="Search hypotheses or methods…"/><button aria-label="Show results"><ArrowRight size={20}/></button></form>
 </div></section>
 <div className="frame columns">
 <section id="library"><div className="sectionhead"><h2>Hypotheses</h2><Link href="/explore">Explore all <ArrowRight size={16}/></Link></div>
 <div className="tabs">{['My hypotheses','Examples'].map((v,i)=><button key={v} aria-pressed={mine===(i===0)} onClick={()=>select(i===0)}>{v}{!i&&<span>{items.length}</span>}</button>)}</div>
 <div className="papers">{list.map(p=>{
 const example='field' in p,idx=example?examples.indexOf(p):-1;
 const content=<><span className="plate">{example?<img src={'/study'+idx+'.svg'} alt=""/>:<FileText size={36}/>}</span><span className="abstract"><small>{example?p.field:p.owner||'Research note'}</small><strong>{p.title}</strong><span>{p.claim}</span></span><ChevronRight size={18}/></>;
 return example?<button className="paper" key={idx} onClick={()=>{open(idx);modal.current?.showModal()}}>{content}</button>:<Link key={p.id} className="paper" href={'/explore?id='+encodeURIComponent(p.id)}>{content}</Link>
 })}</div>
 {!list.length&&<div className="empty"><BookOpen/><h3>{q?'No matching hypotheses':'Your library is empty'}</h3>{q?<button onClick={()=>query('')}>Clear search</button>:<Link className="primary" href="/new"><Plus size={16}/>New hypothesis</Link>}</div>}
 </section>
 <aside><section className="panel"><h2>Workspace summary</h2>
 {([[FileText,'Hypotheses',summary.hypotheses],[Repeat2,'Replications',summary.replications],[GitFork,'Forks',summary.forks],[MessageSquare,'Comments',summary.comments]] as const).map(([I,title,count])=><div className="metric" key={title}><I size={17}/>{title}<b>{count}</b></div>)}<p className="scope-note">Saved in this browser. Hypotheses include forks. Private studies and examples are excluded.</p></section>
 <section className="panel"><h2>Experiment templates</h2>
 {([[Stethoscope,'Clinical study','clinical'],[ListChecks,'Survey study','survey'],[Orbit,'Physics test','physics'],[Brain,'Behavioral experiment','behavioral'],[CodeXml,'Software benchmark','software']] as const).map(([I,title,key])=><Link className="metric" key={key} href={'/new?template='+key}><I size={17}/>{title}<ChevronRight size={15}/></Link>)}</section>
 </aside></div>
 <dialog ref={modal} aria-labelledby="paper-title"><button className="close" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button><small>Example · {sample.field}</small><h2 id="paper-title">{sample.title}</h2><h4>Hypothesis</h4><p>{sample.claim}</p><h4>Method</h4><p>{sample.method}</p><Link className="primary" href={'/new?example='+index}>Use as a starting point <ArrowRight size={16}/></Link></dialog>
 </main>
}
