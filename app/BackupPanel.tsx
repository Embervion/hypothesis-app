"use client";
import { useState } from "react";
import {
  exportBackup,
  parseBackup,
  restore,
  snapshot,
  type Backup,
} from "./backup";
export function downloadFile(name: string, content: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function downloadBackup(prefix: string) {
  const data = exportBackup(localStorage);
  downloadFile(
    prefix + data.savedAt.replace(/:/g, "-") + ".json",
    JSON.stringify(data),
    "application/json",
  );
}
export function BackupPanel() {
  const [pending, preview] = useState<{
      file: Backup;
      previous: ReturnType<typeof snapshot>;
    }>(),
    [message, status] = useState(""),
    [busy, wait] = useState(false);
  return (
    <details className="shelf backup">
      <summary>Back up or restore research</summary>
      <p>
        Includes private studies, attached data, media, notebooks, collections
        and local profiles. Keep this unencrypted file somewhere safe. Save open
        edits first.
      </p>
      <div className="record-tools">
        <button
          onClick={() => {
            try {
              downloadBackup("Hypothesis-");
              status("Backup prepared.");
            } catch {
              status("Unable to export. Check the stored research records.");
            }
          }}
        >
          Download backup
        </button>
        <label>
          Preview backup{" "}
          <input
            type="file"
            disabled={busy}
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              preview(undefined);
              status("");
              if (!f) return;
              wait(true);
              try {
                if (f.size > 32 * 1024 * 1024)
                  throw Error("Backup exceeds 32 MB.");
                const file = parseBackup(await f.text());
                preview({ file, previous: snapshot(localStorage) });
              } catch (err) {
                status(String(err));
              } finally {
                wait(false);
              }
            }}
          />
        </label>
      </div>
      {pending && (
        <div className="record-detail">
          <p>
            {new Date(pending.file.savedAt).toLocaleString()} ·{" "}
            {pending.file.records.hypotheses_v1.length} studies ·{" "}
            {pending.file.records.notebooks_v1.length} notebooks
          </p>
          <p>
            Restoring replaces all local Hypothesis research. A backup of your
            current records will download before replacement.
          </p>
          <button
            onClick={() => {
              if (
                !confirm(
                  "Replace all Hypothesis research in this browser with the previewed backup?",
                )
              )
                return;
              try {
                downloadBackup("Hypothesis-before-restore-");
                restore(localStorage, pending.file, pending.previous);
                location.reload();
              } catch (err) {
                status(String(err));
                preview(undefined);
              }
            }}
          >
            Replace local research
          </button>
          <button onClick={() => preview(undefined)}>Cancel</button>
        </div>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
