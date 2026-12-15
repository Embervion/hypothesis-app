import { jStat } from "jstat";
import {
  numeric,
  fmt,
  Dataset,
  Trial,
  version,
  citation,
  summarizeColumns,
  example,
} from "./data";

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const ss = (a: number[], m: number) => a.reduce((s, x) => s + (x - m) ** 2, 0);
// Evaluate the complementary tail by swapping degrees of freedom to avoid cancellation.
const tail = (f: number, d1: number, d2: number) =>
  f === 0 ? 1 : jStat.centralF.cdf(1 / f, d2, d1);
export function fit(
  data: Dataset,
  x: number,
  y: number,
  anova: boolean,
  level: number,
) {
  if (x === y || !data.columns[x] || !data.columns[y])
    throw Error("Select two different columns.");
  const xs: number[] = [],
    ys: number[] = [],
    groups = new Map<string, number[]>();
  for (const row of data.rows) {
    const a = row[x]?.trim(),
      b = numeric(row[y]);
    if (!a || b === null) continue;
    if (anova) {
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a)!.push(b);
    } else {
      const n = numeric(a);
      if (n === null) continue;
      xs.push(n);
    }
    ys.push(b);
  }
  const n = ys.length,
    excluded = data.rows.length - n;
  const base = [
    data.name + " · v" + data.version,
    data.columns[y] + " by " + data.columns[x],
    n + " rows used · " + excluded + " excluded",
  ];
  if (anova) {
    const k = groups.size;
    if (k < 2 || k > 50 || [...groups.values()].some((g) => g.length < 2))
      throw Error(
        "Choose 2–50 groups with at least two numeric outcomes each.",
      );
    const grand = mean(ys);
    let within = 0,
      between = 0;
    const rows = Array.from(groups, ([label, g]) => {
      const m = mean(g);
      within += ss(g, m);
      between += g.length * (m - grand) ** 2;
      return [label, String(g.length), fmt(m)];
    });
    if (
      !within ||
      [...groups.values()].every((g) => g.every((v) => v === g[0]))
    )
      throw Error("There is no variation within groups.");
    const f = between / (k - 1) / (within / (n - k)),
      p = tail(f, k - 1, n - k);
    if (!Number.isFinite(f + p))
      throw Error("Rescale the data before fitting.");
    return {
      f,
      p,
      rows,
      n,
      excluded,
      lines: [
        "One-way ANOVA",
        ...base,
        "F(" + [k - 1, n - k].join(", ") + ") = " + fmt(f),
        "p = " + fmt(p),
        "η² = " + fmt(between / (between + within)),
      ],
    };
  }
  if (n < 3) throw Error("At least three complete numeric pairs are required.");
  const mx = mean(xs),
    my = mean(ys),
    xx = ss(xs, mx),
    yy = ss(ys, my);
  if (
    !xx ||
    !yy ||
    xs.every((v) => v === xs[0]) ||
    ys.every((v) => v === ys[0])
  )
    throw Error("Both columns need variation.");
  const slope = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / xx;
  const intercept = my - slope * mx;
  const residual = xs.reduce(
    (s, v, i) => s + (ys[i] - my - slope * (v - mx)) ** 2,
    0,
  );
  const r2 = Math.max(0, 1 - residual / yy),
    df = n - 2;
  const se = Math.sqrt(residual / df) / Math.sqrt(xx);
  const half = se * jStat.studentt.inv(0.5 + level / 200, df);
  const p = se ? tail((slope / se) ** 2, 1, df) : null;
  if (![slope, intercept, r2, half, p ?? 0].every(Number.isFinite))
    throw Error("Rescale the data before fitting.");
  return {
    n,
    excluded,
    slope,
    intercept,
    r2,
    p,
    lines: [
      "Simple linear regression",
      ...base,
      "Slope = " + fmt(slope),
      "Intercept = " + fmt(intercept),
      "R² = " + fmt(r2),
      ...(se
        ? [
            level +
              "% slope CI [" +
              fmt(slope - half) +
              ", " +
              fmt(slope + half) +
              "]",
            "Two-sided p = " + fmt(p),
          ]
        : ["Exact fit · inference unavailable"]),
    ],
  };
}

export function manuscript(s: Trial, d: Dataset | undefined, level: number) {
  const plan = s.integrity?.versions.at(-1)?.plan;
  const evidence = s.integrity?.evidence.map(
    (e) =>
      "v" +
      e.version +
      " · " +
      e.direction +
      " · " +
      e.finding +
      " (" +
      e.source +
      ")",
  );
  const refs = [
    ...(s.linkedPapers || []).map(citation),
    ...(s.article?.sources || []),
  ];
  const measurements = d
    ? summarizeColumns(d, level)
        .filter((c) => c.stats)
        .map((c) =>
          [
            c.name,
            "n = " + c.stats!.n,
            "mean = " + fmt(c.stats!.mean),
            "excluded = " + c.excluded,
          ].join(" · "),
        )
    : [];
  return [
    "# " + s.title,
    "Research draft · v" +
      version(s) +
      (s === example ? " · SIMULATED EXAMPLE" : ""),
    "## Abstract",
    s.claim + "\n\n" + (s.actualResult || "[Add the main finding.]"),
    "## Introduction",
    plan?.rationale || "[Explain the motivation.]",
    "## Methods",
    s.method,
    s.article?.methods !== s.method ? s.article?.methods : "",
    "## Results",
    s.actualResult
      ? "Reported result (v" + (s.resultVersion ?? 1) + ") · " + s.actualResult
      : "[No result recorded.]",
    d ? d.name + " · data v" + d.version : "",
    ...measurements,
    ...(evidence || []),
    "## Discussion",
    plan?.bias,
    plan?.uncertainty,
    "[Discuss limitations and alternative explanations.]",
    "## Conclusion",
    s.article?.conclusion || "[State what the results support.]",
    "## References",
    ...(refs.length ? refs : ["[Add sources.]"]),
  ]
    .filter(Boolean)
    .join("\n\n");
}
