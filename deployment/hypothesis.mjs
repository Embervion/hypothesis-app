import {billing} from "./billing.mjs";
// Cloudflare Worker. Bind the exported dist/ directory as ASSETS and run this
// module first on both custom domains so the two homepages stay distinct.
const app = 'https://app.hypothesis.fevdanlabs.com';
const landing = 'hypothesis.fevdanlabs.com';
const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hypothesis • Fevden Labs</title>
<meta name="description" content="Record testable claims, document evidence and compare replications in a browser-based research workspace.">
<link rel="canonical" href="https://${landing}/">
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f9fd;color:#132b45;font:16px/1.6 system-ui,sans-serif}
header,main,footer{width:min(1120px,90%);margin:auto}header,footer,.links{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
header{padding:22px 0;border-bottom:1px solid #cfdbe9}a{color:#16569e;text-underline-offset:4px;font-weight:550}
.brand{font:600 22px Georgia,serif;color:inherit;text-decoration:none}.links{justify-content:start}
.hero{display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:clamp(40px,8vw,110px) 0;gap:24px}
h1,h2{font:400 clamp(56px,7.5vw,98px)/1 Georgia,serif;letter-spacing:-.055em;margin:14px 0 22px}
h2{font-size:29px;letter-spacing:-.03em}p{color:#485f78;margin:0 0 24px}.hero p{font-size:clamp(17px,1.6vw,21px);max-width:460px}
small{font:bold 12px/1.4 system-ui;color:#1c5b9e;letter-spacing:.15em;text-transform:uppercase}
.launch{background:#165ba9;color:white;text-decoration:none;border-radius:7px;padding:13px 20px}
a:hover{text-decoration:underline}a:focus-visible{outline:3px solid #5a98dc;outline-offset:5px}
img{width:100%;display:block}.features{display:grid;grid-template-columns:repeat(3,1fr);gap:36px}
article,footer{border-top:1px solid #cbd9e8;padding:24px 0}footer{font-size:14px}footer p{margin:0;max-width:750px}
@media(max-width:760px){.hero,.features{grid-template-columns:1fr}.hero{padding:42px 0 20px}.features{gap:0}article{padding:16px 0}.hero img{max-height:195px}.links{gap:14px}header{font-size:14px}}
@media(prefers-color-scheme:dark){body{background:#102034;color:#eef5ff}a,small{color:#99cfff}p{color:#bdcfe2}header,article,footer{border-color:#38526d}}
</style></head><body>
<header><a class="brand" href="https://fevdanlabs.com/">Fevden Labs</a><a href="${app}/">Open workspace ↗</a></header>
<main><section class="hero"><div><small>Research software</small><h1>Hypothesis</h1>
<p>Define what would disprove your claim. Record your methods, analyze the data and see which findings hold up across replications.</p>
<div class="links"><a class="launch" href="${app}/">Open Hypothesis →</a><a href="${app}/analysis/?study=sample">Try a sample study</a></div></div>
<picture><source media="(prefers-color-scheme: dark)" srcset="/surface-dark.svg"><img src="/surface.svg" width="710" height="300" style="height:auto" alt="Geometric wireframe with three marked observations"></picture></section>
<section class="features" aria-label="Research workflow">
<article><small>01 / Design</small><h2>Set the criteria</h2><p>Write a prediction, define a falsifier and preregister your plan before adding results. Each revision keeps the earlier version.</p></article>
<article><small>02 / Analysis</small><h2>Examine the data</h2><p>Import CSV or Excel measurements. Plot variables and inspect means, spread and confidence intervals.</p></article>
<article><small>03 / Review</small><h2>Compare findings</h2><p>Read studies side by side, check supporting and conflicting evidence, and export a PDF report with references.</p></article>
</section></main>
<footer><p>Guest studies stay in this browser. Sign in for cloud storage and shared studies, or export a backup in Profile.</p><a href="https://fevdanlabs.com/">Fevden Labs ↗</a></footer>
</body></html>`;

async function serve(request, env) {
  const url = new URL(request.url);
  if (url.origin === app && url.pathname.startsWith("/api/billing/")) return billing(request,env);
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  if (url.hostname === landing) {
   if (url.pathname === '/' || url.pathname === '/index.html') return new Response(request.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
   if (!['/surface.svg','/surface-dark.svg','/favicon.ico'].includes(url.pathname)) return Response.redirect(app+url.pathname+url.search,302);
  }
  return env.ASSETS.fetch(request);
 }

export default {
 async fetch(request,env) {
   const raw=await serve(request,env);
   const response=new Response(raw.body,raw);
   const headers=response.headers;
   headers.set("X-Content-Type-Options","nosniff");
   headers.set("Referrer-Policy","no-referrer");
   headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
   headers.set("Content-Security-Policy","base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'");
   const path=new URL(request.url).pathname;
   if(/^\/(account|api)(\/|$)/.test(path)) headers.set("Cache-Control","private, no-store");
   if(response.ok && path.startsWith("/_next/static/")) headers.set("Cache-Control","public, max-age=31536000, immutable");
   return response;
 }
};
