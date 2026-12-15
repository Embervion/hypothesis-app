"use client";
import { useState } from "react";
import { downloadFile } from "./BackupPanel";
export type Cell = {
  id: string;
  language: "markdown" | "code";
  content: string;
};
type Book = { title: string; cells: Cell[]; updatedAt: string };
export function NotebookEditor({
  book,
  save,
  cancel,
}: {
  book: Book;
  save: (title: string, cells: Cell[], original: string) => void;
  cancel: () => void;
}) {
  const [original] = useState(book.updatedAt),
    [title, rename] = useState(book.title),
    [cells, edit] = useState(book.cells),
    [error, fail] = useState("");
  function patch(i: number, change: Partial<Cell>) {
    edit(cells.map((c, j) => (j === i ? { ...c, ...change } : c)));
  }
  function move(i: number, d: number) {
    const next = [...cells];
    next.splice(i + d, 0, ...next.splice(i, 1));
    edit(next);
  }
  return (
    <div className="notebook">
      <label>
        Notebook title
        <input value={title} onChange={(e) => rename(e.target.value)} />
      </label>
      {cells.map((c, i) => (
        <div className="cell" key={c.id}>
          <div className="record-tools">
            <strong>Cell {i + 1}</strong>
            <select
              aria-label={"Cell " + (i + 1) + " format"}
              value={c.language}
              onChange={(e) =>
                patch(i, { language: e.target.value as Cell["language"] })
              }
            >
              <option value="markdown">Markdown</option>
              <option value="code">Code</option>
            </select>
            <button disabled={!i} onClick={() => move(i, -1)}>
              Move up
            </button>
            <button
              disabled={i === cells.length - 1}
              onClick={() => move(i, 1)}
            >
              Move down
            </button>
            <button
              disabled={cells.length === 1}
              onClick={() => {
                if (!c.content || confirm("Remove this cell from the draft?"))
                  edit(cells.filter((_, j) => i !== j));
              }}
            >
              Remove cell
            </button>
          </div>
          <textarea
            className={c.language === "code" ? "font-mono" : ""}
            aria-label={"Notebook cell " + (i + 1)}
            value={c.content}
            rows={6}
            onChange={(e) => patch(i, { content: e.target.value })}
          />
        </div>
      ))}
      <div className="record-tools">
        <button
          onClick={() =>
            edit([
              ...cells,
              { id: crypto.randomUUID(), language: "markdown", content: "" },
            ])
          }
        >
          Add cell
        </button>
        <button
          onClick={() =>
            downloadFile(
              (title.trim() || "Notebook") + ".md",
              "# " +
                title +
                "\n\n" +
                cells
                  .map((c) =>
                    c.language === "code"
                      ? "~~~\n" + c.content + "\n~~~"
                      : c.content,
                  )
                  .join("\n\n"),
              "text/markdown",
            )
          }
        >
          Export Markdown
        </button>
        <button
          disabled={!title.trim()}
          onClick={() => {
            try {
              save(title.trim(), cells, original);
            } catch (err) {
              fail(String(err));
            }
          }}
        >
          Save notes
        </button>
        <button onClick={cancel}>Cancel</button>
      </div>
      <p>Code cells store text only. Save changes before leaving this page.</p>
      <div role="alert">{error}</div>
    </div>
  );
}
