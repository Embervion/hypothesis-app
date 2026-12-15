"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { readStudies, observeWorkspace } from "../workspace";
import type { Trial } from "../analysis/data";

function fields(s: Trial) {
  const p = s.integrity?.versions.at(-1)?.plan,
    reg = s.integrity?.registration;
  const reports = s.replications || [],
    evidence = s.integrity?.evidence || [];
  return {
    Researcher: s.owner || "Local researcher",
    Plan:
      "v" +
      (s.integrity?.versions.length || 1) +
      (reg ? " · Preregistered v" + reg.version : " · Unregistered"),
    Hypothesis: s.claim,
    Rationale: p?.rationale,
    Method: s.method,
    Prediction: p?.expected,
    Falsifier: p?.falsifier,
    Assumptions: p?.assumptions,
    Uncertainty: p?.uncertainty,
    "Potential bias": p?.bias,
    Outcome: s.actualResult,
    Conclusion: s.article?.conclusion,
    Evidence: evidence
      .map(
        (e) =>
          e.direction +
          " · v" +
          e.version +
          " — " +
          e.finding +
          " (" +
          e.source +
          ")",
      )
      .join("\n"),
    Replications: reports.length
      ? reports.filter((r) => r.outcomeConfirmed).length +
        " of " +
        reports.length +
        " confirmed across versions"
      : "No reports",
    Data: [
      ...(s.datasets || []).map(
        (d) => d.name + " · " + d.rows.length + " rows",
      ),
      s.dataTable && s.dataTable.rows.length + " table rows",
      s.chartData && s.chartData.data.length + " chart points",
    ]
      .filter(Boolean)
      .join("\n"),
    References: s.linkedPapers?.map((p) => p.title).join("\n"),
  };
}
export default function Compare() {
  const [items, set] = useState<Trial[]>([]),
    [ids, choose] = useState<string[]>([]),
    [diff, filter] = useState(false);
  useEffect(() => {
    function refresh() {
      set(readStudies<Trial>());
      const q = new URLSearchParams(location.search);
      choose([q.get("left") || "", q.get("right") || ""]);
    }
    refresh();
    return observeWorkspace(refresh);
  }, []);
  const left = items.find((i) => i.id === ids[0]) || items[0];
  const right =
    items.find((i) => i.id === ids[1] && i !== left) ||
    items.find((i) => i !== left);
  const pair = [left, right],
    a = left && fields(left),
    b = right && fields(right);
  function change(index: number, value: string) {
    const next = pair.map((i) => i!.id);
    if (value === next[1 - index]) next.reverse();
    else next[index] = value;
    choose(next);
    window.history.replaceState(
      null,
      "",
      "?" + new URLSearchParams({ left: next[0], right: next[1] }),
    );
  }
  return (
    <main>
      <Link className="analysisLink" href="/explore">
        ← Explore
      </Link>
      <h1>Compare studies</h1>
      <p>Review the current plans, evidence and outcomes side by side.</p>
      {!a || !b ? (
        <div className="record-detail">
          Save at least two studies to compare them.{" "}
          <Link className="analysisLink" href="/new">
            Create a hypothesis
          </Link>
        </div>
      ) : (
        <>
          <div className="record-tools">
            <label>
              <input
                type="checkbox"
                checked={diff}
                onChange={(e) => filter(e.target.checked)}
              />{" "}
              Differences only
            </label>
            <button onClick={() => change(0, right!.id)}>Swap sides</button>
          </div>
          <div className="comparePair">
            {pair.map((s, i) => (
              <div key={i}>
                <label>
                  {i ? "Right study" : "Left study"}
                  <select
                    value={s!.id}
                    onChange={(e) => change(i, e.target.value)}
                  >
                    {items.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </label>
                <Link
                  className="analysisLink"
                  href={"/study?id=" + encodeURIComponent(s!.id)}
                >
                  {s!.title} ↗
                </Link>
              </div>
            ))}
          </div>
          {(Object.keys(a) as (keyof typeof a)[])
            .filter((k) => !diff || (a[k] || "") !== (b[k] || ""))
            .map((k) => (
              <section key={k} className="compareField">
                <h3>{k}</h3>
                <div className="comparePair">
                  <p>{a[k] || "—"}</p>
                  <p>{b[k] || "—"}</p>
                </div>
              </section>
            ))}
          {diff && JSON.stringify(a) === JSON.stringify(b) && (
            <p>No differences in the compared fields.</p>
          )}
        </>
      )}
    </main>
  );
}
