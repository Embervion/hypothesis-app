// Isolated component-handler regression tests. Run with node tests/workflows.cjs.
// No live storage, browser automation or external services are used here.
const ts=require('typescript'), fs=require('fs'),assert=require('node:assert/strict');
const store=new Map(),alerts=[],listeners={};
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const env={addEventListener:(name,fn)=>listeners[name]=fn,removeEventListener:name=>delete listeners[name]};
let slots=[],idx=0,mount=true,api,view,tick=1700000000000;
const hooks={useState(value){const n=idx++;if(mount)slots[n]=value;return [slots[n],v=>slots[n]=typeof v==='function'?v(slots[n]):v]},useEffect(fn){if(mount)fn()},useMemo:fn=>fn(),useRef:()=>({})};
const modules={react:hooks,'next/navigation':{useSearchParams:()=>new URLSearchParams()},'next/link':'link',recharts:{},'lucide-react':{}};
const response={id:'paper1',doi:'https://doi.org/10.1111/example',title:'Example',publication_year:2025};
class Reader{readAsDataURL(f){this.onload({target:{result:'data:'+f.type+';base64,AA=='}});this.onloadend()}}
function compile(file){
 let src=fs.readFileSync(file,'utf8');
 if(file.endsWith('page.tsx')){
  const names=Array.from(src.matchAll(/^  (?:async )?function (\w+)|^  const \[(\w+),\s*(\w+)\]/gm)).flatMap(m=>m.slice(1).filter(Boolean));
  const pos=src.indexOf('  return (\n    <main');
  if(pos>=0)src=src.slice(0,pos)+'expose({'+names.join(',')+'});\n'+src.slice(pos);
 }
 const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const exports={};
 const scope={exports,require:n=>modules[n]||require(n),expose:o=>api=o,window:env,localStorage:storage,location:{search:''},alert:m=>alerts.push(m),confirm:()=>true,Date:class extends Date{static now(){return tick++}},fetch:async()=>({ok:true,json:async()=>({results:[response]})}),FileReader:Reader,console:{log(){},error(){}},setTimeout:()=>{}};
 new Function(...Object.keys(scope),js)(...Object.values(scope));return exports;
}
const utils=modules['../workspace']=compile('app/workspace.ts');
modules['../examples']=compile('app/examples.ts');
const pages=Object.fromEntries(['new','explore','profile','discover'].map(n=>[n,compile('app/'+n+'/page.tsx').default]));
let current;
function draw(){idx=0;view=current();mount=false}
function visit(n){current=pages[n];slots=[];mount=true;draw();draw()}
function act(fn,...args){const result=api[fn](...args);draw();return result}
function set(values){for(const [key,val] of Object.entries(values))act('set'+key[0].toUpperCase()+key.slice(1),val)}
function nodes(o){if(Array.isArray(o))return o.flatMap(nodes);return o?.props?[o,...nodes(o.props.children)]:[]}
function label(o){return Array.isArray(o)?o.map(label).join(''):o?.props?label(o.props.children):typeof o==='string'||typeof o==='number'?String(o):''}
function click(text){const el=nodes(view).find(n=>n.type==='button'&&(label(n).trim()===text||n.props.title===text));assert.ok(el,'Missing button '+text);el.props.onClick();draw()}
const read=()=>JSON.parse(store.get('hypotheses_v1')||'[]'),root=()=>read().find(h=>h.title==='QA');
const submit=()=>act('handleSubmit',{preventDefault(){}});
async function run(){
 visit('new');
 for(const t of ['clinical','survey','physics','behavioral','software']){act('applyTemplate',t);assert.ok(api.claim&&api.method);act('clearTemplate');assert.equal(api.claim,'')}
 for(const chartType of ['bar','line','pie']){
 set({chartType,title:chartType==='bar'?'QA':chartType,claim:'claim',method:'method',authorName:'Tester',colInput:'time'});
 act('handleAddColumn');set({rowInputs:['12']});act('handleAddTableRow');set({colInput:'result'});act('handleAddColumn');
 set({chartRowInput:'null'});act('handleAddChartRow');assert.equal(api.chartData.length,0);
 set({chartRowInput:'{"name":"A","value":12}'});act('handleAddChartRow');
 set({draft:'notes',isPublished:true,conclusion:'result',sourceInput:'https://example.org'});act('handleAddSource');
 act('handleMediaUpload',{target:{files:[{name:'i',type:'image/png'},{name:'v',type:'video/mp4'}]}});
 set({paperInput:chartType==='line'?'Example':'10.1111/example'});await act('handleSearchPaper');draw();submit();
 const row=read()[0];assert.equal(row.chartData.type,chartType);assert.equal(row.media.length,2);assert.equal(row.chartData.data[0].value,12);assert.equal(row.article.sources.length,1);assert.equal(row.draft,'notes');assert.deepEqual(row.dataTable.rows,[['12','']]);assert.equal(row.linkedPapers[0].paperUrl,response.doi);assert.equal(api.linkedPapers.length,0);assert.equal(row.methodVersions[0].content,row.method)
 }
 console.log('PASS templates, tables, 3 charts, draft, article, sources, mocked media and paper imports');
 visit('explore');const id=root().id;
 for(const forkReason of ['verify','build','disprove']){set({forkingId:id,forkTitle:forkReason,forkReason});act('handleSubmitFork')}
 assert.equal(root().forkCount,3);
 for(let i=0;i<7;i++)act('handleUpvote',id);for(let i=0;i<2;i++)act('handleDownvote',id);
 for(const badge of ['popular','reproducible','controversial']){act('setBadgeFilter',badge);assert.equal(nodes(view).filter(n=>n.type==='article').length,1)}
 act('setBadgeFilter','all');
 const fork=read().find(h=>h.parentId).id;
 for(let i=1;i<=21;i++){
 act('submitReplicationResult',id,fork,'Tester',i%2===0,0,'condition');
 if(i===19)assert.equal(root().metaAnalysis,undefined);
 if(i>=20){assert.equal(root().metaAnalysis.totalReplications,i);assert.equal(root().metaAnalysis.varianceAnalysis.heterogeneityIndex,0)}
 }
 assert.equal(root().metaAnalysis.successfulReplications,10);
 set({commentAuthor:'Tester',commentMessage:'check'});act('handleAddComment',id);click('Agree');visit('explore');assert.equal(root().comments[0].reactions[0].users.length,1);
 act('handleDeleteHypothesis',fork);assert.equal(root().forkCount,2);
 assert.deepEqual(utils.summarize(read()),{hypotheses:5,forks:2,replications:21,comments:1});
 act('handleDeleteComment',id,root().comments[0].id);assert.equal(utils.summarize(read()).comments,0);
 console.log('PASS votes, badges, fork reasons, delete, reaction persistence, summary, 19/20/21 replication boundary');
 set({collaborationHypoId:id,collaborationRequester:'Tester',collaborationTopic:'Review'});act('handleSubmitCollaborationRequest');
 visit('profile');act('handleCollaborationResponse',api.collaborationRequests[0].id,true);assert.equal(api.notebooks.length,1);assert.equal(utils.summarize(read()).replications,21);
 set({selectedHypoForNotebook:id,notebookTitle:'Testing'});act('handleCreateNotebook');assert.equal(api.notebooks.length,2);act('handleDeleteNotebook',api.notebooks[1].id);
 set({commentAuthor:'Tester',commentMessage:'Profile comment'});act('handleAddComment',id);assert.equal(root().comments.length,1);
 visit('discover');assert.ok(label(view).includes('QA'));
 assert.equal(utils.sameOutcome('it fell','it rose'),false);assert.equal(utils.sameOutcome('  IT  fell.','it fell'),true);
 let count=0;const unsubscribe=utils.observeWorkspace(()=>count++);listeners.storage({key:utils.recordsKey});listeners.pageshow();unsubscribe();assert.equal(count,2);
 visit('explore');
 const target=api.items[0].id;
 set({showPrivacySettings:target});click('Make Private');
 assert.ok(read()[0].isPrivate);
 set({inviteeEmail:'qa@example.org'});click('Invite');click('Accept locally');
 assert.ok(read()[0].collaborators.includes('qa@example.org'));click('Publish locally');
 assert.ok(!read()[0].isPrivate);
 set({showImpactDialog:target,impactTypes:['policy'],impactDescription:'trial',impactImplementedBy:'QA',impactImplementationDate:'2026-12-10',impactUrl:'https://example.org'});
 click('Add Impact');assert.equal(read()[0].realWorldImpact.description,'trial');
 set({showImpactDialog:target,impactDescription:'updated',impactTypes:['other'],impactImplementedBy:'QA',impactImplementationDate:'2026-12-11'});
 click('Update Impact');assert.equal(read()[0].realWorldImpact.description,'updated');
 for(const outcome of ['speed up','speed down']){
 set({predictionHypoId:target,predictionAuthor:outcome,predictionOutcome:outcome});click('Lock Prediction');
 }
 set({submittingResultsId:target,actualResult:'Speed up.'});click('✓ Finalize Results');
 assert.deepEqual(read()[0].predictions.map(p=>p.correctness),['correct','incorrect']);
 console.log('PASS private status, local invitations, publication, impact create/update and scoring both forecasts');
 act('handleClearAll');assert.equal(read().length,0);
 console.log('PASS collaboration, notebooks, profile comments, discovery, outcome matching, sync, isolated clear');
}
run().catch(e=>{console.error(e);process.exitCode=1})
