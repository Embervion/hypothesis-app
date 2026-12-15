const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const js = ts.transpileModule(fs.readFileSync("app/account/email.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const mod = {};
new Function("exports", js)(mod);
assert.equal(mod.maskEmail("researcher@example.com"), "r•••@e•••.com");
assert.equal(mod.maskEmail(""), "");
assert.throws(() => mod.matchingPassword("abc", "abc"));
assert.throws(() =>
  mod.matchingPassword("sample test phrase", "sample test phrase2"),
);
assert.equal(
  mod.matchingPassword("sample test phrase", "sample test phrase"),
  "sample test phrase",
);
console.log("PASS masked email hint, password confirmation and minimum length");
