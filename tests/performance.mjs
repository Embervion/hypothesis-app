import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {gzipSync} from "node:zlib";

for(const route of ["","account","new","analysis","explore","profile","discover","study","compare"]){
 const html=readFileSync("dist/"+route+"/index.html","utf8");
 const scripts=new Set(Array.from(html.matchAll(/<script[^>]+src="(\/_next\/static\/[^"]+\.js)"/g),m=>m[1]));
 assert.ok(scripts.size,"No initial JS for "+route);
 let size=0;
 for(const path of scripts){
   assert.ok(existsSync("dist"+path));
   const bytes=readFileSync("dist"+path);
   assert.ok(bytes.length<800000,"Unexpected large eager bundle "+path);
   size+=gzipSync(bytes).length;
 }
 console.log("/"+route,Math.ceil(size/1024)+" KiB initial JS (gzip)");
 assert.ok(size<500*1024,"Initial bundle exceeded 500 KiB on "+route);
}
