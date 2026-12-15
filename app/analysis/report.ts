import {
  Trial,
  Dataset,
  version,
  compare,
  citation,
  fmt,
  summarizeColumns,
  example,
} from "./data";

export function report(s: Trial, data: Dataset | undefined, level: number) {
  const history = s.integrity,
    reg = history?.registration,
    v = history?.versions.at(-1),
    plan = v?.plan;
  const heading = (text: string) => ({
    text,
    fontSize: 15,
    bold: true,
    color: "#14549a",
    margin: [0, 15, 0, 5],
  });
  const entry = (label: string, value?: string) =>
    value
      ? {
          text: [{ text: label + "   ", bold: true }, value],
          margin: [0, 3, 0, 2],
        }
      : "";
  const table = (body: string[][], widths: (number | string)[]) => ({
    layout: "lightHorizontalLines",
    fontSize: 9,
    table: {
      widths,
      headerRows: 1,
      body: body.map((r, i) =>
        i
          ? r
          : r.map((text) => ({
              text,
              bold: true,
              color: "#174871",
              fillColor: "#edf4fa",
            })),
      ),
    },
  });
  const r = compare(s, level);
  const rows = data
    ? summarizeColumns(data, level).flatMap(({ name, stats: t, excluded }) =>
        t
          ? [
              [
                name,
                String(t.n),
                String(excluded),
                fmt(t.mean),
                fmt(t.median),
                fmt(t.sd),
                fmt(t.low) + " – " + fmt(t.high),
              ],
            ]
          : [],
      )
    : [];
  return {
    pageSize: "A4",
    pageMargins: [48, 58, 48, 52],
    defaultStyle: { fontSize: 10, color: "#1c3249", lineHeight: 1.25 },
    header: {
      text: "H Y P O T H E S I S     /     RESEARCH REPORT",
      margin: [48, 25],
      color: "#175aab",
      bold: true,
      fontSize: 9,
    },
    footer: (i: number, n: number) => ({
      text: new Date().toISOString().slice(0, 10) + "    •    " + i + " / " + n,
      alignment: "right",
      margin: [0, 14, 48, 0],
      fontSize: 9,
    }),
    content: [
      { text: s.title, fontSize: 23, bold: true },
      {
        text:
          s === example
            ? "SIMULATED EXAMPLE"
            : (s.owner || "Local researcher") +
              "   /   v" +
              version(s) +
              "   /   " +
              (reg
                ? "Preregistered v" + reg.version + " on " + reg.at
                : "No preregistration"),
        color: "#526a80",
      },
      heading("Research design"),
      entry("Claim", s.claim),
      entry("Rationale", plan?.rationale),
      entry("Method", s.method),
      entry("Prediction", plan?.expected),
      entry("Falsifier", plan?.falsifier),
      entry("Assumptions", plan?.assumptions),
      entry("Uncertainty", plan?.uncertainty),
      entry("Bias", plan?.bias),
      heading("Results"),
      entry("Outcome", s.actualResult || "No outcome recorded."),
      entry("Reported methods", s.article?.methods),
      entry("Conclusion", s.article?.conclusion),
      ...(data
        ? [
            entry(
              "Dataset",
              data.name +
                " · v" +
                data.version +
                " · " +
                data.rows.length +
                " rows",
            ),
            ...(rows.length
              ? [
                  table(
                    [
                      [
                        "Variable",
                        "N",
                        "Omitted",
                        "Mean",
                        "Median",
                        "SD",
                        level + "% CI",
                      ],
                      ...rows,
                    ],
                    ["*", 30, 43, 57, 55, 52, 96],
                  ),
                  entry(
                    "Method",
                    "Two-sided Student t interval for each mean. Assumes independent observations. Blank and nonnumeric cells omitted. SD and intervals require at least two readings.",
                  ),
                ]
              : ["No numeric observations."]),
          ]
        : []),
      ...(history?.evidence.length
        ? [
            heading("Evidence"),
            ...history.evidence.map((e) =>
              entry(
                e.direction + " · v" + e.version,
                e.finding + " — " + e.source + " (" + e.author + ")",
              ),
            ),
          ]
        : []),
      heading("Replications"),
      r.n
        ? entry(
            "Confirmed",
            r.yes +
              " of " +
              r.n +
              " · " +
              fmt(r.rate) +
              "% (" +
              level +
              "% Wilson interval " +
              fmt(r.low) +
              "% to " +
              fmt(r.high) +
              "%, all versions)",
          )
        : "No replication reports.",
      ...(s.replications || []).map((a) =>
        entry(
          a.researcher + " · v" + (a.version || 1),
          (a.outcomeConfirmed ? "Confirmed" : "Failed") +
            " · Effect " +
            fmt(a.effectSize ?? null) +
            " " +
            (a.notes || ""),
        ),
      ),
      ...(history
        ? [
            heading("Version history"),
            ...history.versions.map((a) =>
              entry(
                "v" + a.version + " · " + a.at.slice(0, 10),
                a.reason + (a.retrospective ? " (retrospective)" : ""),
              ),
            ),
          ]
        : []),
      ...(s.linkedPapers?.length || s.article?.sources?.length
        ? [
            heading("References"),
            ...[
              ...(s.linkedPapers || []).map(citation),
              ...(s.article?.sources || []),
            ].map((x, i) => entry("[" + (i + 1) + "]", x)),
          ]
        : []),
    ],
  };
}
export async function makePDF(
  s: Trial,
  data: Dataset | undefined,
  level: number,
) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  return pdf.createPdf(report(s, data, level), undefined, undefined, fonts);
}
