"use client";
import { usePro, PlanNotice } from "../account/access";
import { Models, Network, Draft } from "./tools";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Line,
  Bar,
  ComposedChart,
  Scatter,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Brush,
} from "recharts";
import { readStudies, saveRecords, observeWorkspace } from "../workspace";
import {
  Trial,
  Dataset,
  example,
  datasets,
  version,
  numeric,
  summarizeColumns,
  compare,
  fmt,
  workbook,
  csv,
  addPaper,
  bib,
  citation,
} from "./data";
import { makePDF } from "./report";
import "./style.css";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Grid({ data }: { data: Dataset }) {
  return (
    <>
      <p>
        {data.rows.length} rows · {data.columns.length} columns{" "}
        {data.rows.length > 10 ? "· First 10 shown" : ""}
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {data.columns.map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.slice(0, 10).map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
type Save = (edit: (s: Trial) => Partial<Trial>, message: string) => boolean;
function Importer({
  s,
  attach,
}: {
  s: Trial;
  attach: (data: Dataset) => boolean;
}) {
  const [pending, preview] = useState<Dataset>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [book, setBook] = useState<Awaited<ReturnType<typeof workbook>>>(),
    [file, setFile] = useState("");
  function sheet(b: NonNullable<typeof book>, i: number, name: string) {
    fail("");
    preview(undefined);
    try {
      preview({
        ...b.read(i),
        name: name + " / " + b.names[i],
        at: "",
        id: "",
        version: version(s),
      });
    } catch (e) {
      fail(String(e));
    }
  }
  async function load(f: File) {
    wait(true);
    fail("");
    preview(undefined);
    setBook(undefined);
    setFile(f.name);
    try {
      if (f.size > 2 * 1024 * 1024) throw Error("Choose a file under 2 MB.");
      if (/\.csv$/i.test(f.name))
        preview({
          ...csv(await f.text()),
          name: f.name,
          at: "",
          id: "",
          version: version(s),
        });
      else if (/\.xlsx$/i.test(f.name)) {
        const b = await workbook(await f.arrayBuffer());
        setBook(b);
        sheet(b, 0, f.name);
      } else throw Error("Choose a CSV or XLSX file.");
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Import measurements</h2>
      <p>
        UTF-8 CSV or Excel (.xlsx) with a header row. Up to 2 MB, 5,000 rows, 50
        columns and 50,000 cells. Paste formulas as values first.
      </p>
      <input
        type="file"
        aria-label="Import dataset"
        disabled={busy}
        accept=".csv,.xlsx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) load(f);
        }}
      />
      {busy && <p>Reading file…</p>}
      {book && (
        <label>
          Worksheet
          <select
            key={file}
            onChange={(e) => sheet(book, +e.target.value, file)}
          >
            {book.names.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {pending && (
        <>
          <h3>Preview · {pending.name}</h3>
          <Grid data={pending} />
          <p>
            Attaching results permanently closes preregistration. This adds a
            new dataset to v{pending.version} and preserves earlier data.
          </p>
          <button
            className="action"
            onClick={() => {
              if (
                attach({
                  ...pending,
                  at: new Date().toISOString(),
                  id: crypto.randomUUID(),
                })
              ) {
                preview(undefined);
                setBook(undefined);
              }
            }}
          >
            Attach dataset
          </button>{" "}
          <button
            onClick={() => {
              preview(undefined);
              setBook(undefined);
              fail("");
            }}
          >
            Cancel
          </button>
        </>
      )}
    </section>
  );
}
function Plot({ data, level }: { data: Dataset; level: number }) {
  const cols = useMemo(() => summarizeColumns(data, level), [data, level]),
    numbers = cols.filter((c) => c.stats);
  const [x, X] = useState(data.columns.length > 1 ? 0 : -1),
    [y, Y] = useState((numbers.find((c) => c.i !== 0) || numbers[0])?.i ?? 0),
    [kind, K] = useState("Line");
  const points = useMemo(
    () =>
      data.rows.flatMap((row, i) => {
        const a =
            x === -1 ? i + 1 : kind === "Scatter" ? numeric(row[x]) : row[x],
          b = numeric(row[y]);
        return a === null || a === "" || b === null ? [] : [{ a, b }];
      }),
    [x, y, kind, data],
  );
  const xlabel = data.columns[x] || "Row",
    ylabel = data.columns[y];
  return (
    <section>
      <h2>{data.name}</h2>
      <div className="row">
        <label>
          Chart
          <select value={kind} onChange={(e) => K(e.target.value)}>
            {["Line", "Bar", "Scatter"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          X axis
          <select value={x} onChange={(e) => X(+e.target.value)}>
            <option value={-1}>Row</option>
            {cols.map((c) => (
              <option key={c.i} value={c.i}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Y axis
          <select value={y} onChange={(e) => Y(+e.target.value)}>
            {numbers.map((c) => (
              <option key={c.i} value={c.i}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {points.length ? (
        <div style={{ height: 310 }}>
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 600, height: 310 }}
          >
            <ComposedChart
              key={kind + x + ":" + y}
              data={points}
              margin={{ top: 15, right: 24, bottom: 10, left: 4 }}
            >
              <CartesianGrid stroke="#e4ebf2" vertical={false} />
              <XAxis
                dataKey="a"
                type={kind === "Scatter" ? "number" : "category"}
                name={xlabel}
                minTickGap={25}
                tickFormatter={(v) => String(v).slice(0, 15)}
              />
              <YAxis width={58} tickFormatter={fmt} />
              <Tooltip labelFormatter={(v) => xlabel + " · " + v} />
              {kind === "Bar" ? (
                <Bar
                  dataKey="b"
                  name={ylabel}
                  fill="#175aab"
                  isAnimationActive={false}
                />
              ) : kind === "Scatter" ? (
                <Scatter
                  dataKey="b"
                  name={ylabel}
                  fill="#14766d"
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  dataKey="b"
                  name={ylabel}
                  stroke="#175aab"
                  strokeWidth={2}
                  dot={points.length < 100}
                  isAnimationActive={false}
                />
              )}
              {points.length > 15 && (
                <Brush dataKey="a" height={22} stroke="#175aab" />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p>No matching observations. Scatter requires numeric pairs.</p>
      )}
      <p>
        {points.length} of {data.rows.length} pairs available.{" "}
        {kind !== "Scatter" ? "X follows row order. " : ""}Statistics use the
        entire dataset.
      </p>
      <h3>Column statistics</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Variable",
                "N",
                "Omitted",
                "Mean",
                "Median",
                "SD",
                "Min",
                "Max",
                level + "% CI for mean",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {numbers.map(
              ({ i, name, stats: t, excluded }) =>
                t && (
                  <tr key={i}>
                    <td>{name}</td>
                    <td>{t.n}</td>
                    <td>{excluded}</td>
                    {[t.mean, t.median, t.sd, t.min, t.max].map((n, j) => (
                      <td key={j}>{fmt(n)}</td>
                    ))}
                    <td>{t.n > 1 ? fmt(t.low) + " to " + fmt(t.high) : "—"}</td>
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      <p>
        Two-sided Student’s t intervals assume independent measurements and
        approximately normal means. Sample SD and intervals require two or more
        observations. Blank and nonnumeric values are omitted per column.
      </p>
      <details>
        <summary>View measurements</summary>
        <Grid data={data} />
      </details>
    </section>
  );
}
function References({ s, save }: { s: Trial; save: Save }) {
  const papers = s.linkedPapers || [];
  return (
    <section>
      <div className="row">
        <h2>Linked papers</h2>
        {!!papers.length && (
          <button onClick={() => download("references.bib", bib(papers))}>
            Export BibTeX
          </button>
        )}
      </div>
      {papers.map((p) => (
        <div className="row ref" key={p.id}>
          <div>
            {citation(p)}{" "}
            {p.paperUrl && /^https?:\/\//i.test(p.paperUrl) && (
              <a href={p.paperUrl} target="_blank" rel="noopener noreferrer">
                Open paper ↗
              </a>
            )}
          </div>
          <button
            onClick={() => {
              if (confirm("Remove this reference?"))
                save(
                  (t) => ({
                    linkedPapers: t.linkedPapers?.filter((r) => r.id !== p.id),
                  }),
                  "Reference removed.",
                );
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form),
            get = (k: string) => String(f.get(k) || "").trim();
          if (
            save(
              (t) => ({
                linkedPapers: addPaper(t.linkedPapers || [], {
                  id: crypto.randomUUID(),
                  title: get("title"),
                  doi: get("doi"),
                  authors: get("authors")
                    .split(";")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  year: Number(get("year")) || undefined,
                  citationCount: 0,
                  addedAt: new Date().toISOString(),
                }),
              }),
              "Reference linked.",
            )
          )
            form.reset();
        }}
      >
        <label>
          Paper title
          <input name="title" required />
        </label>
        <div className="row">
          <label>
            Authors (semicolon separated)
            <input name="authors" />
          </label>
          <label>
            Year
            <input type="number" min="1000" max="9999" name="year" />
          </label>
          <label>
            DOI
            <input name="doi" required placeholder="10.1234/example" />
          </label>
        </div>
        <button className="action">Link paper</button>
      </form>
    </section>
  );
}
function Comparison({ studies, level }: { studies: Trial[]; level: number }) {
  const [search, set] = useState("");
  return (
    <section>
      <h2>Replication outcomes</h2>
      <p>
        All versions combined. Wilson intervals show uncertainty in confirmation
        rates. Compare mean effects only when the units and methods match.
      </p>
      <label>
        Filter studies
        <input
          type="search"
          value={search}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Study</th>
              <th>Confirmed</th>
              <th>Rate</th>
              <th>{level}% interval</th>
              <th>Mean effect</th>
            </tr>
          </thead>
          <tbody>
            {studies
              .filter((s) =>
                s.title.toLowerCase().includes(search.toLowerCase()),
              )
              .map((s) => compare(s, level))
              .map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={"/study?id=" + encodeURIComponent(r.id)}>
                      {r.title}
                    </Link>
                  </td>
                  <td>
                    {r.yes} / {r.n}
                  </td>
                  <td>
                    {r.n ? (
                      <>
                        {fmt(r.rate)}%
                        <meter min="0" max="100" value={r.rate!} />
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {r.n ? fmt(r.low) + "% to " + fmt(r.high) + "%" : "—"}
                  </td>
                  <td>{fmt(r.effect)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!studies.some((s) => s.replications?.length) && (
        <p>
          Submit a verification fork’s replication report in Explore to see
          results here.
        </p>
      )}
    </section>
  );
}
export default function Analysis() {
  const [tab, T] = useState("Data & statistics");
  function selectStudy(id: string) {
    pick(id);
    window.history.replaceState(null, "", "?study=" + encodeURIComponent(id));
  }
  const [items, set] = useState<Trial[]>([]),
    [id, pick] = useState(""),
    [problem, error] = useState("");
  useEffect(() => {
    function refresh() {
      try {
        set(readStudies<Trial>());
        pick(new URLSearchParams(location.search).get("study") || "");
        error("");
      } catch {
        error("Unable to read your studies. Check browser storage.");
      }
    }
    refresh();
    return observeWorkspace(refresh);
  }, []);
  const missing = id && id !== example.id && !items.some((t) => t.id === id);
  const s =
    id === example.id || missing
      ? example
      : items.find((t) => t.id === id) || items[0] || example;
  return (
    <main className="analysis">
      <h1>Analysis</h1>
      <p>
        Explore measurements, compare replications and prepare a research
        report.
      </p>
      {missing && (
        <p role="alert">
          Study unavailable in this workspace. Showing the simulated example.
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      <label>
        Study
        <select value={s.id} onChange={(e) => selectStudy(e.target.value)}>
          {[...items, example].map((t) => (
            <option key={t.id} value={t.id}>
              {t === example ? "Example · " : ""}
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <Workspace
        tab={tab}
        T={T}
        selectStudy={selectStudy}
        key={s.id}
        s={s}
        items={items}
        set={set}
      />
    </main>
  );
}
function Workspace({
  tab,
  T,
  selectStudy,
  s,
  items,
  set,
}: {
  s: Trial;
  items: Trial[];
  set: (list: Trial[]) => void;
  tab: string;
  T: (tab: string) => void;
  selectStudy: (id: string) => void;
}) {
  const access = usePro();
  const [level, L] = useState(95),
    [choice, D] = useState(""),
    [message, M] = useState(""),
    [busy, B] = useState(false);
  const list = useMemo(() => datasets(s), [s]),
    data = list.find((a) => a.id === choice) || list[0];
  const save: Save = (edit, msg) => {
    try {
      const all = readStudies<Trial>(),
        current = all.find((t) => t.id === s.id);
      if (
        !current ||
        version(current) !== version(s) ||
        current.id === example.id
      )
        throw Error("Study changed. Reload before saving.");
      const updated = all.map((t) =>
        t === current ? { ...current, ...edit(current) } : t,
      );
      saveRecords(updated);
      set(updated);
      M(msg);
      return true;
    } catch (e) {
      M(String(e));
      return false;
    }
  };
  return (
    <>
      {s === example ? (
        <p>
          Simulated example · <Link href="/new">Create a study</Link> or select
          a saved study to import data and manage references. Records stay in
          this workspace.
        </p>
      ) : (
        <p>
          <Link href={"/study?id=" + encodeURIComponent(s.id)}>
            Open study · v{version(s)} →
          </Link>{" "}
          · Saved in this workspace
        </p>
      )}
      <div className="row">
        <label>
          Confidence
          <select value={level} onChange={(e) => L(+e.target.value)}>
            {[90, 95, 99].map((n) => (
              <option key={n} value={n}>
                {n}%
              </option>
            ))}
          </select>
        </label>
        {!!list.length && (
          <label>
            Report dataset
            <select value={data.id} onChange={(e) => D(e.target.value)}>
              {list.map((a, i) => (
                <option key={a.id} value={a.id}>
                  {i + 1}. {a.name} · v{a.version}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          className="action"
          disabled={busy}
          onClick={async () => {
            B(true);
            M("");
            try {
              const pdf = await makePDF(s, data, level);
              pdf.download("Hypothesis-" + s.id + ".pdf", () => B(false));
            } catch {
              M("Report could not be generated.");
              B(false);
            }
          }}
        >
          {busy ? "Preparing…" : "Download PDF"}
        </button>
      </div>
      <div className="row switch">
        {[
          "Data & statistics",
          "Models",
          "Replications",
          "References",
          "Map",
          "Manuscript",
        ].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              T(t);
              M("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="status">{message}</div>
      {s !== example &&
      access !== "pro" &&
      ["Models", "Manuscript"].includes(tab) ? (
        <section>
          <h2>{tab}</h2>
          <PlanNotice access={access} />
          <button onClick={() => selectStudy(example.id)}>
            Try the simulated example
          </button>
        </section>
      ) : tab === "Models" ? (
        data ? (
          <Models key={data.id} data={data} level={level} download={download} />
        ) : (
          <p>Import measurements under Data &amp; statistics first.</p>
        )
      ) : tab === "Map" ? (
        <>
          {access !== "pro" && <PlanNotice access={access} />}
          <Network
            editable={access === "pro"}
            selectStudy={selectStudy}
            s={s}
            items={items}
            save={save}
          />
        </>
      ) : tab === "Manuscript" ? (
        <Draft s={s} data={data} level={level} download={download} />
      ) : tab === "Replications" ? (
        <Comparison studies={items} level={level} />
      ) : tab === "References" ? (
        s === example ? (
          <p>Select a saved study to link papers.</p>
        ) : (
          <References s={s} save={save} />
        )
      ) : (
        <>
          {s !== example && (
            <Importer
              s={s}
              attach={(a) => {
                const ok = save(
                  (t) => ({ datasets: [a, ...(t.datasets || [])] }),
                  "Dataset attached.",
                );
                if (ok) D(a.id);
                return ok;
              }}
            />
          )}
          {data && <Plot key={data.id} data={data} level={level} />}
          <button
            onClick={() => {
              const d = example.dataTable!;
              download(
                "pendulum.csv",
                [d.columns, ...d.rows].map((r) => r.join(",")).join("\n"),
              );
            }}
          >
            Download sample CSV
          </button>
        </>
      )}
    </>
  );
}
