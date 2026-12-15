const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
const {syncWorkspace}=require('../app/account/sync.ts');
const {workspace,selectWorkspace,readStudies,saveRecords,memoryWorkspace}=require('../app/workspace.ts');
const {exportBackup,restore,snapshot}=require('../app/backup.ts');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const make=id=>({id,title:id,claim:"QA",method:"Trial",createdAt:new Date().toISOString()});
async function test(){
 global.localStorage=memoryWorkspace({},()=>{});
 saveRecords([make('guest')]);
 const calls=[],status=[];
 let release;
 const a=syncWorkspace(undefined,0,async(data,revision)=>{
 calls.push([data,revision]);if(!revision)await new Promise(resolve=>release=resolve);
 },s=>status.push(s));
 selectWorkspace(a.store);
 assert.equal(readStudies().length,0);
 restore(workspace(),exportBackup(localStorage),snapshot(workspace()));
 await tick();
 assert.equal(calls.length,1);
 assert.equal(calls[0][0].hypotheses_v1[0].id,'guest');
 saveRecords([make('private')]);await tick();
 assert.equal(calls.length,1);
 assert.ok(a.pending());
 release();await tick();
 assert.equal(calls.length,2);
 assert.equal(calls[1][1],1);
 assert.equal(calls[1][0].hypotheses_v1[0].id,'private');
 assert.equal(status.at(-1),'Saved');
 a.stop();selectWorkspace();
 assert.equal(readStudies()[0].id,'guest');
 const b=syncWorkspace(undefined,0,async()=>{throw Error('offline')},s=>status.push(s));
 selectWorkspace(b.store);assert.deepEqual(readStudies(),[]);
 saveRecords([make("other")]);await tick();
 assert.equal(status.at(-1),'offline');
 assert.ok(b.pending());
 assert.equal(exportBackup(workspace()).records.hypotheses_v1[0].id,'other');
 b.stop();selectWorkspace();
 assert.equal(readStudies()[0].id,'guest');
 console.log("PASS guest isolation, intentional import, queued revisions, recovery export and account switching");
}
test().catch(e=>{console.error(e);process.exitCode=1});

async function twoClients(){
 let revision=0, records;
 const connect=(updates)=>syncWorkspace(records,revision,async(next,expected)=>{
   if(revision!==expected)throw Error('conflict');
   records=structuredClone(next);
   revision++;
 },s=>updates.push(s));
 const a=connect([]),status=[];
 a.store.setItem("hypotheses_v1",JSON.stringify([make("first")]));
 await tick();
 const b=connect(status);
 assert.equal(JSON.parse(b.store.getItem('hypotheses_v1'))[0].id,'first');
 a.store.setItem("hypotheses_v1",JSON.stringify([make("newer")]));
 await tick();
 b.store.setItem("hypotheses_v1",JSON.stringify([make("stale")]));
 await tick();
 assert.equal(status.at(-1),'conflict');
 assert.equal(records.hypotheses_v1[0].id,'newer');
 assert.equal(exportBackup(b.store).records.hypotheses_v1[0].id,'stale');
 const refreshed=connect([]);
 refreshed.store.setItem("hypotheses_v1",JSON.stringify([make("second device")]));
 await tick();
 assert.equal(JSON.parse(connect([]).store.getItem("hypotheses_v1"))[0].id,'second device');
 console.log('PASS independent sync clients, conflict retention, reopen and reverse sync');
}
twoClients().catch(e=>{console.error(e);process.exitCode=1});
