export const blankCriteria = {
  rationale: "", expected: "", falsifier: "", assumptions: "", uncertainty: "", bias: ""
};
export type Criteria = typeof blankCriteria;
export type Plan = Criteria & {title:string;claim:string;method:string};
type Revision = {
  version:number; plan:Plan; at:string; author:string; reason:string; retrospective:boolean;
};
export type Evidence = {
  direction:"Supports"|"Contradicts"; finding:string; source:string; author:string;
};
export type Integrity = {
  versions:Revision[];
  registration?:{version:number;at:string;author:string};
  evidence:(Evidence & {version:number;at:string})[];
};
export type Study = {
  title:string;claim:string;method:string;createdAt:string;owner?:string;
  integrity?:Integrity;actualResult?:string;article?:unknown;
  datasets?:unknown[];replications?:unknown[];dataTable?:{rows:unknown[]};chartData?:{data:unknown[]};
};
export function validate(plan:Plan){
  const required=[plan.title,plan.claim,plan.rationale,plan.method,plan.expected,plan.falsifier];
  if(required.some(value=>!value.trim()))return "Complete the title and all five research questions.";
  if(plan.expected.trim().toLowerCase()===plan.falsifier.trim().toLowerCase())
    return "Describe different outcomes for support and falsification.";
  return "";
}
export function hasResults(study:Study){
  return Boolean(study.datasets?.length || study.actualResult || study.article || study.dataTable?.rows.length ||
    study.chartData?.data.length || study.replications?.length || study.integrity?.evidence.length);
}
export function baseline(study:Study, criteria:Criteria=blankCriteria,reason="Imported study"):Integrity{
  const {title,claim,method,createdAt,owner}=study;
  return {versions:[{version:1,at:createdAt,author:owner||"Local researcher",reason,
    plan:{title,claim,method,...criteria},retrospective:hasResults(study)}],evidence:[]};
}
export function copyPlan(study:Study,title:string,reason:string){
  const plan=study.integrity?.versions.at(-1)?.plan;
  if(!plan)return undefined;
  const {title:_,claim,method,...criteria}=plan;
  return baseline({title,claim,method,owner:study.owner,createdAt:new Date().toISOString()},criteria,reason);
}
export function register(study:Study,author:string):Integrity{
  const history=study.integrity || baseline(study);
  const last=history.versions.at(-1)!;
  const problem=validate(last.plan);
  if(problem)throw Error(problem);
  if(history.registration || hasResults(study) || history.versions.some(v=>v.retrospective))
    throw Error("Preregistration is closed for this study.");
  if(!author.trim())throw Error("Enter a researcher name.");
  return {...history,registration:{author:author.trim(),version:last.version,at:new Date().toISOString()}};
}
export function revise(study:Study,plan:Plan,author:string,reason:string):Integrity{
  const history=study.integrity || baseline(study);
  const last=history.versions.at(-1)!;
  const error=validate(plan);
  if(error)throw Error(error);
  if(!author.trim()||!reason.trim())throw Error("Enter your name and explain the revision.");
  if((Object.keys(plan) as (keyof Plan)[]).every(key=>plan[key].trim()===last.plan[key].trim()))
    throw Error("Change at least one field before saving a revision.");
  const version={version:last.version+1,plan:{...plan},at:new Date().toISOString(),
    author:author.trim(),reason:reason.trim(),retrospective:hasResults(study)};
  return {...history,versions:[...history.versions,version]};
}
export function addEvidence(study:Study,entry:Evidence):Integrity{
  const history=study.integrity || baseline(study);
  if(!entry.source.trim()||!entry.finding.trim()||!entry.author.trim())
    throw Error("Enter a finding, a source and your name.");
  const record={...entry,version:history.versions.at(-1)!.version,at:new Date().toISOString()};
  return {...history,evidence:[...history.evidence,record]};
}
