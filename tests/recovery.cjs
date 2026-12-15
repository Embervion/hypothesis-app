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
for (const address of [
  "test@gmailcom",
  "test@.org",
  "test@lab..org",
  "test@lab.",
  "test@@lab.org",
  "test@lab org",
]) {
  assert.throws(() => mod.validateEmail(address), /dot/);
}
mod.validateEmail("test+qa@research.example.org");
assert.equal(mod.emailLimit({ code: "over_email_send_rate_limit" }), true);
assert.equal(mod.emailLimit(Error("Email rate limit exceeded")), true);
assert.equal(
  mod.emailLimit({ status: 429, code: "over_request_rate_limit" }),
  false,
);
assert.equal(mod.emailLimit(null), false);
console.log(
  "PASS missing domain dot blocked and email throttle distinguished from other errors",
);
