import { memoryWorkspace } from "../workspace";
import { exportBackup, type Backup } from "../backup";
type Records = Backup["records"];
export function syncWorkspace(
  initial: Records | undefined,
  start: number,
  write: (records: Records, revision: number) => Promise<void>,
  notify: (status: string) => void,
) {
  let revision = start,
    dirty = false,
    writing = false,
    stopped = false,
    failed = false;
  const store = memoryWorkspace(initial || {}, () => {
    dirty = true;
    if (!failed) queueMicrotask(flush);
  });
  async function flush() {
    if (writing || stopped || failed || !dirty) return;
    writing = true;
    notify("Saving…");
    try {
      while (!stopped && dirty) {
        const data = exportBackup(store).records;
        dirty = false;
        await write(data, revision);
        revision++;
      }
      if (!stopped) notify("Saved");
    } catch (e) {
      dirty = true;
      failed = true;
      if (!stopped) notify(e instanceof Error ? e.message : "Sync failed");
    } finally {
      writing = false;
    }
  }
  return {
    store,
    stop() {
      stopped = true;
    },
    retry() {
      failed = false;
      void flush();
    },
    pending: () => dirty || writing,
  };
}
