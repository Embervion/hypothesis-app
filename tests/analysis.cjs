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
const a = require("../app/analysis/data.ts"),
  { makePDF } = require("../app/analysis/report.ts"),
  { hasResults } = require("../app/integrity.ts");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " vs " + b);
async function test() {
  const data = {
    ...a.csv('\uFEFFlabel,amount\r\n"test, A",1\r\nB,\r\nC,NA\r\nD,-1e2'),
    name: "QA",
    version: 1,
  };
  assert.equal(data.rows[0][0], "test, A");
  assert.equal(a.summarizeColumns(data, 95)[1].excluded, 2);
  assert.equal(a.summarizeColumns(data, 95)[1].stats.mean, -49.5);
  for (const bad of [
    "",
    "a,A\n1,2",
    "a,b\n1",
    "a\nnot numeric",
    'a\n"bad',
    "a,\n1,2",
    "a\n" + "1\n".repeat(5001),
  ])
    assert.throws(() => a.csv(bad));
  const Excel = require("exceljs"),
    book = new Excel.Workbook();
  book.addWorksheet("Study").addRows([
    ["A", "B"],
    ["x", 1],
    ["y", 2],
  ]);
  book.addWorksheet("Unsafe").addRows([["A"], [{ formula: "1+2", result: 3 }]]);
  const read = await a.workbook(await book.xlsx.writeBuffer());
  assert.deepEqual(read.names, ["Study", "Unsafe"]);
  assert.equal(read.read(0).rows[1][1], "2");
  assert.throws(() => read.read(1), /formula/);
  assert.equal(hasResults({ datasets: [data] }), true);
  const { saveRecords } = require("../app/workspace.ts");
  let db = "[]";
  global.localStorage = {
    getItem: () => db,
    setItem: (_, value) => {
      db = value;
    },
  };
  global.alert = () => {};
  saveRecords([{ id: "qa", datasets: [data] }]);
  saveRecords([{ id: "qa", datasets: [{ ...data, name: "second" }, data] }]);
  assert.throws(
    () => saveRecords([{ id: "qa", datasets: [data] }]),
    /Newer measurements/,
  );
  assert.equal(JSON.parse(db)[0].datasets.length, 2);
  console.log("PASS CSV validation, Excel workbook and preregistration guard");
  const t = a.describe([1, 2, 3, 4, 5], 95);
  close(t.low, 1.0367568385);
  close(t.high, 4.9632431615);
  close(t.sd, Math.sqrt(2.5));
  assert.equal(a.describe([1], 95).low, null);
  assert.equal(a.describe([], 95), null);
  assert.equal(a.describe([2, 4, 1, 9], 90).median, 3);
  const s = {
    ...a.example,
    replications: [
      { researcher: "A", outcomeConfirmed: true, effectSize: 0 },
      { researcher: "B", outcomeConfirmed: false, effectSize: 2 },
    ],
  };
  const r = a.compare(s, 95);
  close(r.low, 9.45312057);
  close(r.high, 90.54687943);
  assert.equal(r.effect, 1);
  assert.equal(a.compare(a.example, 95).rate, null);
  console.log(
    "PASS means, sample SD, t and Wilson intervals, missing and zero values",
  );
  const paper = {
    title: "First & second",
    authors: ["Smith, J."],
    doi: "10.1234/Example",
  };
  s.linkedPapers = a.addPaper([], paper);
  assert.throws(() =>
    a.addPaper(s.linkedPapers, {
      ...paper,
      doi: "https://doi.org/10.1234/example",
    }),
  );
  assert.match(a.bib(s.linkedPapers), /First \\& second/);
  const pdf = await makePDF(s, data, 95);
  const buffer = await new Promise((resolve) => pdf.getBuffer(resolve));
  assert.equal(buffer.slice(0, 5).toString(), "%PDF-");
  if (process.env.QA_REPORT) fs.writeFileSync(process.env.QA_REPORT, buffer);
  console.log("PASS DOI normalization, BibTeX, PDF rendering");
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Reference values from scipy.stats.linregress and the F(2,6) survival function.
const {fit, manuscript} = require("../app/analysis/models.ts");
const sample=(rows)=>({name:"Trial",version:2,columns:["x","y"],rows:rows.map(r=>r.map(String))});
const d=sample([[1,2],[2,4],[3,5],[4,4],[5,5],["NA",88],[7,""]]);
const m=fit(d,0,1,false,95);
close(m.slope,.6);
close(m.intercept,2.2);
close(m.r2,.6);
close(m.p,.12402706265755445);
assert.equal(m.excluded,2);
assert.throws(()=>fit(d,0,0,false,95));
assert.throws(()=>fit(sample([[1,2],[1,3],[1,4]]),0,1,false,95));
assert.equal(fit(sample([[1,2],[2,4],[3,6]]),0,1,false,95).p,null);
const groups=sample([["A",1],["A",2],["A",3],["B",4],["B",5],["B",6],["C",7],["C",8],["C",9],["",6]]);
const testF=fit(groups,0,1,true,95);
close(testF.f,27);
close(testF.p,.001);
assert.equal(testF.excluded,1);
assert.throws(()=>fit(d,0,1,true,95));
assert.throws(()=>fit(sample([[1,2],[1,2],[2,3],[2,3]]),0,1,true,95));
const draft=manuscript(a.example,d,95);
assert.match(draft,/SIMULATED EXAMPLE/);
assert.match(draft,/Trial · data v2/);
assert.match(draft,/No result recorded/);
assert.match(draft,/y · n = 6/);
console.log("PASS regression, ANOVA, draft provenance, exclusions and invalid inputs");
