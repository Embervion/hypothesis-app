import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import worker from '../deployment/hypothesis.mjs';
const base='https://hypothesis.fevdanlabs.com',app='https://app.hypothesis.fevdanlabs.com';
const env={ASSETS:{fetch(req){const path=new URL(req.url).pathname;return new Response(path,{status:existsSync('dist'+path+(path.endsWith('/')?'index.html':''))?200:404})}}};
const get=async(path,method='GET')=>worker.fetch(new Request(path,{method}),env);
const html=await (await get(base)).text();
for(const path of ['/', '/analysis/?study=sample']){
 assert.ok(html.includes('href="'+app+path+'"'));
 assert.equal((await get(app+path)).status,200);
}
for(const path of ['/surface.svg','/surface-dark.svg'])assert.equal((await get(base+path)).status,200);
assert.equal((await get(base+'/explore/?q=light')).headers.get('Location'),app+'/explore/?q=light');
assert.equal(await (await get(base,'HEAD')).text(),'');
assert.equal((await get(base,'POST')).status,405);
assert.ok(html.includes('https://fevdanlabs.com/'));
console.log('PASS landing page, app and sample links, mesh assets, deep links and request methods');
const card=readFileSync('deployment/catalog.html','utf8');
for (const href of [base,app]) {
 assert.ok(card.includes('href="'+href+'/"'));
 assert.equal((await get(href)).status,200);
}
console.log('PASS company catalog fragment links');
