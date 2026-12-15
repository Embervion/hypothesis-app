"use client";
import {useState} from 'react';
import {History,LockKeyhole,NotebookPen,FilePenLine} from 'lucide-react';
import {addEvidence,baseline,hasResults,register,revise,validate} from './integrity';
import type {Study,Plan,Criteria,Evidence,Integrity} from './integrity';
const questions=[
 ['rationale','Why do you believe this?','Explain the observation or previous work that led to the claim.'],
 ['expected','What result would support it?','Predict a measurable outcome, including the direction or threshold.'],
 ['falsifier','What result would disprove it?','Specify an observation that would make you reject the claim.'],
 ['assumptions','Assumptions','Which conditions must hold for the test to be valid?'],
 ['uncertainty','Uncertainties','Consider measurement error, sample size or alternative explanations.'],
 ['bias','Potential biases','What might skew the findings? How will you limit its effect?']
] as const;
export function CriteriaFields({value,change,part}:{value:Criteria;change:(v:Criteria)=>void;part:"why"|"outcomes"|"limits"}){
 const range=part==="why"?questions.slice(0,1):part==="limits"?questions.slice(3):questions.slice(1,3);
 return <div className="criteria">{range.map(([key,label,hint])=><label key={key}>{label}
   <textarea rows={2} required={part!=="limits"} value={value[key]} placeholder={hint}
    onChange={e=>change({...value,[key]:e.target.value})}/>
 </label>)}</div>
}
function snapshot(plan:Plan){
 return <dl className="facts">{([['Title',plan.title],['Claim',plan.claim],['Method',plan.method],
 ...questions.map(([key,label])=>[label,plan[key]])]).map(([label,value])=>
 <div key={label}><dt>{label}</dt><dd>{value||'Not recorded'}</dd></div>)}</dl>
}
const date=(s:string)=>new Date(s).toLocaleString();
export function Research({study,save}:{study:Study;save:(record:Integrity)=>void}){
 const history=study.integrity||baseline(study);
 const current=history.versions.at(-1)!;
 const reg=history.registration;
 const original=history.versions.find(v=>v.version===reg?.version);
 const [mode,setMode]=useState("");
 const [editing,setEditing]=useState(current.version);
 const [plan,setPlan]=useState(current.plan);
 const [author,setAuthor]=useState(study.owner||"");
 const [reason,setReason]=useState("");
 const [finding,setFinding]=useState("");
 const [source,setSource]=useState("");
 const [direction,setDirection]=useState<Evidence["direction"]>("Supports");
 const [filter,filterBy]=useState("All");
 const [error,setError]=useState("");
 function start(next:string){
   setError("");setPlan(current.plan);setEditing(current.version);setReason("");
   setFinding("");setSource("");setDirection("Supports");setMode(next);
 }
 function commit(){
   try{
     if(editing!==current.version)throw Error("Another revision was saved. Reopen this form to use the latest version.");
     const record=mode==="revise"?revise(study,plan,author,reason):mode==="register"?register(study,author):
      addEvidence(study,{direction,finding,source,author});
     save(record);setMode("");filterBy("All");setError("");
   }catch(e){setError((e as Error).message)}
 }
 const incomplete=!!validate(current.plan);
 const closed=hasResults(study)||current.retrospective;
 const update=(value:Criteria)=>setPlan({...plan,...value});
 const counts=(kind:string)=>history.evidence.filter(e=>e.direction===kind).length;
 return <section className="integrity">
  <div className="ir-head"><h3>Research record</h3><span>Version {current.version}</span></div>
  {reg&&original?<details className="locked"><summary><LockKeyhole size={15}/> Preregistered v{reg.version} · {date(reg.at)}</summary>
    <p>Locked locally by {reg.author}. Subsequent amendments are separate.</p>{snapshot(original.plan)}</details>:
    <p className="muted">{closed?"Results or evidence recorded. Preregistration is closed.":incomplete?"This study predates the research questions. Add a revision to complete the record.":"No preregistration recorded."}</p>}
  {reg&&reg.version!==current.version&&<p className="muted">The active plan is an amendment. Version {reg.version} remains the registered plan.</p>}
  <dl className="facts">{questions.slice(0,3).map(([key,label])=>current.plan[key]&&<div key={key}><dt>{label}</dt><dd>{current.plan[key]}</dd></div>)}</dl>
  <details><summary>Limitations and assumptions</summary><dl className="facts">{questions.slice(3).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{current.plan[key]||"Not recorded"}</dd></div>)}</dl></details>
  <details><summary><History size={16}/> Version history ({history.versions.length})</summary>
    {history.versions.slice().reverse().map(v=><details key={v.version}><summary>v{v.version} · {v.author} · {date(v.at)}{reg?.version===v.version?" · Registered":""}{v.retrospective?" · After results or evidence":""}</summary>
      <p>{v.reason}</p>{snapshot(v.plan)}</details>)}
  </details>
  <div className="ir-head"><h4>Evidence</h4><span>{counts("Supports")} supporting · {counts("Contradicts")} contradicting</span></div>
  {history.evidence.length>0&&<>
    <div className="ir-actions">{["All","Supports","Contradicts"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>filterBy(f)}>{f}</button>)}</div>
    {history.evidence.filter(e=>filter==="All"||e.direction===filter).slice().reverse().map((e,i)=><div className="finding" data-direction={e.direction} key={i}>
      <strong>{e.direction} v{e.version}</strong> · {e.author} · {date(e.at)}
      <p>{e.finding}</p>{/^https?:\/\//i.test(e.source)?<a href={e.source} target="_blank" rel="noreferrer">{e.source}</a>:e.source}
    </div>)}
  </>}
  {!mode?<div className="ir-actions">
    <button onClick={()=>start("revise")}><FilePenLine size={15}/>New revision</button>
    <button onClick={()=>start("evidence")}><NotebookPen size={15}/>Add evidence</button>
    {!reg&&!closed&&!incomplete&&<button onClick={()=>start("register")}><LockKeyhole size={15}/>Preregister</button>}
  </div>:<form className="ir-editor" onSubmit={e=>{e.preventDefault();commit()}}>
    <h4>{mode==="register"?"Preregister version "+current.version:mode==="revise"?"Create version "+(current.version+1):"Record evidence for v"+current.version}</h4>
    <label>Researcher<input required value={author} onChange={e=>setAuthor(e.target.value)}/></label>
    {mode==="register"?<>
      {snapshot(current.plan)}
      <label className="attest"><input type="checkbox" required/>I have not collected or reviewed the results of this test. Lock this plan in this browser.</label>
    </>:mode==="revise"?<>
      <label>Study title<input required value={plan.title} onChange={e=>setPlan({...plan,title:e.target.value})}/></label>
      <label>Claim<textarea required value={plan.claim} onChange={e=>setPlan({...plan,claim:e.target.value})}/></label>
      <CriteriaFields value={plan} change={update} part="why"/>
      <label>Independent testing method<textarea rows={4} required value={plan.method} onChange={e=>setPlan({...plan,method:e.target.value})}/></label>
      <CriteriaFields value={plan} change={update} part="outcomes"/>
      <CriteriaFields value={plan} change={update} part="limits"/>
      <label>Reason for revision<textarea required value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <p>The previous plan remains in history. Existing findings and forecasts remain linked to their original versions.</p>
    </>:<>
      <label>Relationship to claim<select value={direction} onChange={e=>setDirection(e.target.value as Evidence["direction"])}><option>Supports</option><option>Contradicts</option></select></label>
      <label>Finding<textarea required value={finding} onChange={e=>setFinding(e.target.value)}/></label>
      <label>Source or citation<input required placeholder="DOI, URL, publication or observation log" value={source} onChange={e=>setSource(e.target.value)}/></label>
      <p>Evidence is timestamped and kept with this version. Recording evidence closes preregistration.</p>
    </>}
    {error&&<p role="alert">{error}</p>}
    <div className="ir-actions"><button type="submit">{mode==="revise"?"Save revision":mode==="register"?"Lock plan":"Save evidence"}</button><button type="button" onClick={()=>start("")}>Cancel</button></div>
  </form>}
 </section>
}
