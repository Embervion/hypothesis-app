import { jStat } from "jstat";
import { parse } from "csv-parse/browser/esm/sync";
import type { Study } from "../integrity";

export type Dataset = {
  id: string;
  name: string;
  columns: string[];
  rows: string[][];
  version: number;
  at: string;
};
export type Paper = {
  id: string;
  title: string;
  authors: string[];
  year?: number;
  doi: string;
  paperUrl?: string;
  addedAt: string;
  citationCount: number;
  openalex_id?: string;
};
export type Trial = Omit<
  Study,
  "replications" | "dataTable" | "chartData" | "article" | "datasets"
> & {
  id: string;
  parentId?: string;
  connections?: {
    target: string;
    relation: "Supports" | "Contradicts" | "Depends on";
  }[];
  isPrivate?: boolean;
  resultVersion?: number;
  datasets?: Dataset[];
  linkedPapers?: Paper[];
  dataTable?: { columns: string[]; rows: string[][] };
  chartData?: { label: string; data: Record<string, unknown>[] };
  article?: { conclusion: string; sources: string[]; methods: string };
  replications?: {
    researcher: string;
    version?: number;
    outcomeConfirmed: boolean;
    effectSize?: number;
    notes?: string;
  }[];
};
export const version = (s: Trial) => s.integrity?.versions.length || 1;
export const example: Trial = {
  id: "sample",
  title: "Pendulum length and period",
  claim: "Longer pendulums have a longer period.",
  method:
    "Compare the time per cycle across six lengths. These illustrative readings are simulated.",
  createdAt: "",
  owner: "Example",
  dataTable: {
    columns: ["Length (cm)", "Period (s)", "Repeat (s)"],
    rows: [
      ["10", "0.63", "0.64"],
      ["20", "0.90", "0.89"],
      ["30", "1.10", "1.11"],
      ["40", "1.27", "1.26"],
      ["50", "1.42", "1.41"],
      ["60", "1.55", "1.56"],
    ],
  },
};
export function datasets(s: Trial): Dataset[] {
  const list = [...(s.datasets || [])];
  if (s.dataTable?.rows.length)
    list.push({
      id: "table",
      name: s === example ? "Simulated readings" : "Original data table",
      version: 1,
      at: s.createdAt,
      ...s.dataTable,
    });
  if (s.chartData?.data.length) {
    const data = s.chartData.data.filter((x) => x && typeof x === "object");
    const columns = [...new Set(data.flatMap((x) => Object.keys(x)))];
    if (columns.length)
      list.push({
        id: "chart",
        name: s.chartData.label || "Original chart",
        columns,
        rows: data.map((x) => columns.map((c) => String(x[c] ?? ""))),
        version: 1,
        at: s.createdAt,
      });
  }
  return list;
}
export function numeric(raw: string) {
  const s = raw?.trim();
  if (!s || !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= 1e140 ? n : null;
}
export function validateRows(input: unknown[][]) {
  const [head, ...rows] = input.filter((row) =>
    row.some((v) => String(v ?? "").trim()),
  );
  if (!head || !rows.length)
    throw Error("Include column names and at least one data row.");
  if (
    head.length > 50 ||
    rows.length > 5000 ||
    head.length * rows.length > 50000
  )
    throw Error("Limit each table to 5,000 rows, 50 columns and 50,000 cells.");
  const columns = Array.from(head, (x) => String(x ?? "").trim());
  if (
    columns.some((c) => !c || c.length > 120) ||
    new Set(columns.map((c) => c.toLowerCase())).size !== columns.length
  )
    throw Error(
      "Column names must be unique, nonempty and at most 120 characters.",
    );
  const clean = rows.map((row, i) => {
    if (row.length !== columns.length)
      throw Error(
        "Row " +
          (i + 2) +
          " has " +
          row.length +
          " fields. Expected " +
          columns.length +
          ".",
      );
    return Array.from(row, (v) => String(v ?? "").trim());
  });
  if (!clean.some((row) => row.some((x) => numeric(x) !== null)))
    throw Error(
      "Include at least one numeric column. Use a period for decimals.",
    );
  return { columns, rows: clean };
}
export function csv(text: string) {
  if (text.includes("\0") || text.includes("\uFFFD"))
    throw Error("Use a UTF-8 CSV file.");
  return validateRows(
    parse(text, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      max_record_size: 150000,
    }),
  );
}
export async function workbook(buffer: ArrayBuffer) {
  const { default: Excel } = await import("exceljs");
  const book = new Excel.Workbook();
  await book.xlsx.load(buffer);
  const sheets = book.worksheets.filter(
    (w) => w.state === "visible" && w.actualRowCount > 0,
  );
  if (!sheets.length) throw Error("No visible worksheets with data.");
  return {
    names: sheets.map((s) => s.name),
    read: (index: number) => {
      const sheet = sheets[index];
      if (
        sheet.rowCount > 5001 ||
        sheet.columnCount > 50 ||
        sheet.rowCount * sheet.columnCount > 50050
      )
        throw Error("Worksheet exceeds the size limit. Trim unused cells.");
      const rows: unknown[][] = [];
      sheet.eachRow((row) =>
        rows.push(
          Array.from({ length: sheet.columnCount }, (_, i) => {
            const cell = row.getCell(i + 1),
              v = cell.value;
            if (v instanceof Date) return v.toISOString().slice(0, 10);
            if (v && typeof v === "object") {
              if ("formula" in v || "sharedFormula" in v || "error" in v)
                throw Error(
                  "Cell " +
                    cell.address +
                    " contains a formula or error. Paste values before importing.",
                );
              return cell.text;
            }
            return v;
          }),
        ),
      );
      return validateRows(rows);
    },
  };
}
export function describe(values: number[], confidence: number) {
  const n = values.length;
  if (!n) return null;
  const sorted = [...values].sort((a, b) => a - b);
  let mean = 0,
    ss = 0;
  values.forEach((x, i) => {
    const diff = x - mean;
    mean += diff / (i + 1);
    ss += diff * (x - mean);
  });
  const sd = n > 1 ? Math.sqrt(Math.max(0, ss) / (n - 1)) : null;
  const margin =
    sd === null
      ? null
      : (jStat.studentt.inv(0.5 + confidence / 200, n - 1) * sd) / Math.sqrt(n);
  return {
    n,
    mean,
    median: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    sd,
    min: sorted[0],
    max: sorted[n - 1],
    low: margin === null ? null : mean - margin,
    high: margin === null ? null : mean + margin,
  };
}
export function compare(study: Trial, confidence: number) {
  const reports = study.replications || [],
    n = reports.length,
    yes = reports.filter((r) => r.outcomeConfirmed).length;
  const p = n ? yes / n : 0,
    z = jStat.normal.inv(0.5 + confidence / 200, 0, 1),
    k = z * z;
  const center = (yes + k / 2) / (n + k),
    radius = n ? (z * Math.sqrt(n * p * (1 - p) + k / 4)) / (n + k) : 0;
  const effects = reports.flatMap((r) =>
    typeof r.effectSize === "number" && Number.isFinite(r.effectSize)
      ? [r.effectSize]
      : [],
  );
  return {
    id: study.id,
    title: study.title,
    n,
    yes,
    rate: n ? p * 100 : null,
    low: n ? Math.max(0, center - radius) * 100 : null,
    high: n ? Math.min(1, center + radius) * 100 : null,
    effect: describe(effects, confidence)?.mean ?? null,
  };
}
export function fmt(x: number | null) {
  return x === null ? "—" : Number(x.toPrecision(5)).toString();
}
export function citation(p: Paper) {
  return [
    p.authors.join(", "),
    p.year ? "(" + p.year + ")." : "",
    p.title,
    p.doi || p.paperUrl,
  ]
    .filter(Boolean)
    .join(" ");
}
export function bib(papers: Paper[]) {
  const clean = (s: string) =>
    s.replace(/[{}\\\r\n]/g, " ").replace(/([%&_#])/g, "\\$1");
  return papers
    .map(
      (p, i) =>
        "@misc{hypothesis" +
        (i + 1) +
        ",\n" +
        Object.entries({
          title: p.title,
          author: p.authors.join(" and "),
          year: p.year,
          doi: p.doi.replace(/^https?:\/\/doi\.org\//i, ""),
          url: p.paperUrl,
        })
          .filter(([, v]) => v)
          .map(([key, v]) => "  " + key + " = {" + clean(String(v)) + "}")
          .join(",\n") +
        "\n}",
    )
    .join("\n\n");
}
export function summarizeColumns(data: Dataset, confidence: number) {
  return data.columns.map((name, i) => {
    const values = data.rows
      .map((r) => numeric(r[i]))
      .filter((x) => x !== null);
    return {
      name,
      i,
      stats: describe(values, confidence),
      excluded: data.rows.length - values.length,
    };
  });
}
export function doiKey(raw: string) {
  return raw
    .trim()
    .replace(/^(https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "")
    .toLowerCase();
}
export function addPaper(papers: Paper[], paper: Paper) {
  const key = doiKey(paper.doi);
  if (!paper.title.trim() || !/^10\.\d{4,9}\/\S+$/.test(key))
    throw Error("Enter a title and a DOI such as 10.1234/example.");
  if (papers.some((p) => doiKey(p.doi) === key))
    throw Error("This DOI is already linked.");
  const url = "https://doi.org/" + key;
  return [...papers, { ...paper, doi: url, paperUrl: url }];
}
