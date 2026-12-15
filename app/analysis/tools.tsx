import { useState } from "react";
import { Trial, Dataset, example } from "./data";
import { fit, manuscript } from "./models";
type Download = (name: string, body: string) => void;
export function Models({
  data,
  level,
  download,
}: {
  data: Dataset;
  level: number;
  download: Download;
}) {
  const [anova, A] = useState(false),
    [x, X] = useState(0),
    [y, Y] = useState(1);
  let result: ReturnType<typeof fit> | undefined, problem: string | undefined;
  try {
    result = fit(data, x, y, anova, level);
  } catch (e) {
    problem = (e as Error).message;
  }
  const options = data.columns.map((c, i) => (
    <option key={i} value={i}>
      {c}
    </option>
  ));
  return (
    <section>
      <h2>Statistical models</h2>
      <div className="row">
        <label>
          Model
          <select
            value={anova ? "a" : "r"}
            onChange={(e) => A(e.target.value === "a")}
          >
            <option value="r">Linear regression</option>
            <option value="a">One-way ANOVA</option>
          </select>
        </label>
        <label>
          {anova ? "Group" : "Predictor"}
          <select value={x} onChange={(e) => X(+e.target.value)}>
            {options}
          </select>
        </label>
        <label>
          Outcome
          <select value={y} onChange={(e) => Y(+e.target.value)}>
            {options}
          </select>
        </label>
      </div>
      <p>
        {anova
          ? "Use independent groups with similar variances and approximately normal residuals. Group labels are case sensitive. Blank labels and nonnumeric outcomes are excluded."
          : "Use independent observations with a linear trend. Inference assumes normal errors with constant variance. Incomplete and nonnumeric pairs are excluded."}
      </p>
      {problem && <p role="status">{problem}</p>}
      {result && (
        <>
          <div className="modelGrid" aria-live="polite">
            {result.lines.slice(3).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
          {result.rows && (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Group</th>
                    <th>Count</th>
                    <th>Mean</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button
            onClick={() =>
              download(
                "model.txt",
                [
                  ...result.lines,
                  ...(result.rows || []).map((row) => row.join(" · ")),
                ].join("\n"),
              )
            }
          >
            Download model results
          </button>
        </>
      )}
    </section>
  );
}
export function Draft({
  s,
  data,
  level,
  download,
}: {
  s: Trial;
  data?: Dataset;
  level: number;
  download: Download;
}) {
  const body = manuscript(s, data, level);
  return (
    <section>
      <h2>Manuscript draft</h2>
      <p>
        Compiled from the selected study and dataset. Review version labels and
        complete bracketed sections before sharing.
      </p>
      <button
        className="action"
        onClick={() => download("study-" + s.id + ".md", body)}
      >
        Download Markdown
      </button>
      <pre className="draft">{body}</pre>
    </section>
  );
}

type Connection = NonNullable<Trial["connections"]>[number];
export function Network({
  editable,
  s,
  items,
  selectStudy,
  save,
}: {
  s: Trial;
  editable: boolean;
  items: Trial[];
  selectStudy: (id: string) => void;
  save: (edit: (t: Trial) => Partial<Trial>, m: string) => boolean;
}) {
  const [target, pick] = useState(""),
    [relation, choose] = useState<Connection["relation"]>("Supports");
  const others = items.filter((t) => t.id !== s.id);
  const links = others
    .map((t) => {
      const kinds: string[] = [];
      if (t.id === s.parentId) kinds.push("Parent study");
      if (t.parentId === s.id) kinds.push("Fork");
      const outgoing = s.connections?.find((c) => c.target === t.id);
      const incoming = t.connections?.find((c) => c.target === s.id);
      if (outgoing) kinds.push("→ " + outgoing.relation);
      if (incoming) kinds.push("← " + incoming.relation);
      return { t, kinds, outgoing };
    })
    .filter((l) => l.kinds.length);
  function update(id: string, add: boolean) {
    if (!editable) return;
    save(
      (current) => ({
        connections: [
          ...(current.connections || []).filter((c) => c.target !== id),
          ...(add ? [{ target: id, relation }] : []),
        ],
      }),
      add ? "Connection saved." : "Connection removed.",
    );
  }
  return (
    <section>
      <h2>Hypothesis map</h2>
      <p>
        Explore direct connections. Arrows point from the study making the claim
        to the linked study. These are researcher annotations.
      </p>
      {!editable ? (
        <p>Read-only map · saved connections remain visible.</p>
      ) : s === example || !others.length ? (
        <p>
          Select a saved study and create a second study or fork to connect
          them.
        </p>
      ) : (
        <div className="row">
          <label>
            This study
            <select
              value={relation}
              onChange={(e) => choose(e.target.value as Connection["relation"])}
            >
              {["Supports", "Contradicts", "Depends on"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            Related study
            <select value={target} onChange={(e) => pick(e.target.value)}>
              <option value="">Select study</option>
              {others.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <button
            className="action"
            disabled={!others.some((t) => t.id === target)}
            onClick={() => update(target, true)}
          >
            Save connection
          </button>
        </div>
      )}
      {!!links.length && (
        <div className="network">
          <strong>{s.title}</strong>
          <div>
            {links.map(({ t, kinds, outgoing }) => (
              <div className="branch" key={t.id}>
                <small>{kinds.join(" · ")}</small>
                <button className="mapLink" onClick={() => selectStudy(t.id)}>
                  {t.title}
                </button>
                {editable && outgoing && (
                  <button onClick={() => update(t.id, false)}>
                    Remove outgoing link
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
