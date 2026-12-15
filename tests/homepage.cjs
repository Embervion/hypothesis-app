const assert = require('node:assert/strict');
const fs = require('node:fs');
const css = fs.readFileSync('app/globals.css', 'utf8');
const svg = fs.readFileSync('public/surface.svg', 'utf8');
assert.match(css, /\.hero:after\s*\{background:url\('\/surface\.svg'\)/);
assert.match(css, /\.dark \.home \.hero::after\s*\{[^}]*surface-dark\.svg[^}]*opacity: 1/);
assert.ok((svg.match(/<path /g)||[]).length > 1000);
assert.match(fs.readFileSync('app/page.tsx','utf8'), /className="hero"/);
console.log('PASS Falsovane homepage mesh asset and dark theme visibility rules');
const dark = fs.readFileSync('dist/surface-dark.svg', 'utf8');
const geometry = s => s.replace(/#[0-9a-f]{6}/gi, '');
assert.equal(geometry(svg)===geometry(dark),true);
assert.ok(dark.includes('#82c6ff') && dark.includes('#1d354d'));
console.log('PASS both palettes keep the entire geometric net');
const React = require('react');
const ts = require('typescript');
const {renderToStaticMarkup} = require('react-dom/server');
const nav = {};
const js = ts.transpileModule(fs.readFileSync('app/navigation.tsx','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}
}).outputText;
const mocks={'next/link':'a','next/navigation':{usePathname:()=>'/'},'./theme-toggle':{ThemeToggle:()=>null}};
new Function('exports','require',js)(nav,name=>mocks[name]??require(name));
const header=renderToStaticMarkup(React.createElement(nav.Navigation));
assert.match(header,/<a class="brand" href="\/">.*Falsovane<\/a>/);
assert.ok(header.includes('New hypothesis'));
for(const route of ['','account','new','analysis','explore','profile','discover','study','compare']){
  assert.match(fs.readFileSync('dist/'+route+'/index.html','utf8'), /<title>Falsovane<\/title>/);
}
console.log('PASS Falsovane header and browser titles across all nine routes');
