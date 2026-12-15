// Build an isolated browser-only preview. Keep the Firebase app and API intact.
import {cpSync,rmSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const dir='sites-preview-build';
rmSync(dir,{recursive:true,force:true});
mkdirSync(dir);
for(const item of ['app','lib/utils.ts','components','public','tsconfig.json','postcss.config.mjs','tailwind.config.ts','models.ts','package.json']) cpSync(item,dir+'/'+item,{recursive:true});
// Keep both theme palettes on the same geometry.
const surface = readFileSync('public/surface.svg','utf8');
writeFileSync(dir+'/public/surface-dark.svg', surface
  .replaceAll('#dfedff','#1d354d')
  .replaceAll('#bad1ed','#48647c')
  .replaceAll('#387ccc','#82c6ff')
  .replaceAll('#2265ba','#a4ddff')
  .replaceAll('#3869a8','#81b0d9')
  .replaceAll('#144c9d','#48a8ff'));
process.chdir(dir);
const edit=(file,fn)=>writeFileSync(file,fn(readFileSync(file,'utf8')));
rmSync('app/hypos',{recursive:true});
rmSync('app/auth',{recursive:true});
writeFileSync('next.config.mjs','export default {output:"export",trailingSlash:true,experimental:{cpus:2}}');
writeFileSync('components/auth-context.tsx',`"use client";
export function useAuth(){return {user:null as null|{id:string,email:string},loading:false,logout:async()=>{}}}
export function AuthProvider({children}:{children:React.ReactNode}){return children}
`);
edit('app/explore/page.tsx',s=>s.replace('export default function ExplorePage()', 'import {Suspense} from "react";\nexport default function ExplorePage(){return <Suspense fallback={<p>Loading…</p>}><ExploreContent /></Suspense>}\nfunction ExploreContent()'));
execFileSync(process.execPath,['../node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit'});
process.chdir('..');
rmSync('dist',{recursive:true,force:true});
renameSync(dir+'/out','dist');
