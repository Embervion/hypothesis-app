import { z } from "zod";
const str = z.string(),
  num = z.number(),
  id = str.min(1),
  flag = z.boolean(),
  strings = z.array(str);
const link = str.refine((v) => !v || /^https?:\/\//i.test(v));
const table = { columns: strings, rows: z.array(strings) };
const audit = { version: num, author: str, at: str };
const plan = z.looseObject({
  title: str,
  claim: str,
  method: str,
  rationale: str,
  expected: str,
  falsifier: str,
  assumptions: str,
  uncertainty: str,
  bias: str,
});
const integrity = z
  .looseObject({
    versions: z
      .array(
        z.looseObject({ ...audit, reason: str, plan, retrospective: flag }),
      )
      .min(1),
    evidence: z.array(
      z.looseObject({
        ...audit,
        direction: z.enum(["Supports", "Contradicts"]),
        finding: str,
        source: str,
      }),
    ),
    registration: z.looseObject(audit).optional(),
  })
  .refine(
    (h) =>
      h.versions.every((v, i) => v.version === i + 1) &&
      [...h.evidence, ...(h.registration ? [h.registration] : [])].every(
        (v) => !!h.versions[v.version - 1],
      ),
  );
const reviewer = z.looseObject({
  name: str,
  expertiseTags: strings,
  successfulReplications: num,
  failedReplications: num,
  totalReviews: num,
  reliabilityScore: num,
});
const study = z.looseObject({
  id,
  title: str,
  claim: str,
  method: str,
  createdAt: str,
  integrity: integrity.optional(),
  ...z
    .object({
      owner: str,
      parentId: str,
      connections: z.array(
        z.object({
          target: id,
          relation: z.enum(["Supports", "Contradicts", "Depends on"]),
        }),
      ),
      bookmarked: flag,
      collections: strings,
      collaborators: strings,
      isPrivate: flag,
      draft: str,
      actualResult: str,
      upvotes: num,
      downvotes: num,
      dataTable: z.looseObject(table),
      chartData: z.looseObject({
        label: str,
        dataKey: str,
        type: z.enum(["line", "bar", "pie"]),
        data: z.array(z.record(str, z.unknown())),
      }),
      datasets: z.array(
        z.looseObject({ ...table, id, name: str, at: str, version: num }),
      ),
      article: z.looseObject({
        methods: str,
        conclusion: str,
        sources: strings,
      }),
      media: z.array(
        z.looseObject({
          type: z.enum(["image", "video"]),
          name: str,
          data: str.regex(/^data:(image|video)\//i),
        }),
      ),
      linkedPapers: z.array(
        z.looseObject({
          id,
          title: str,
          authors: strings,
          doi: str,
          paperUrl: link.optional(),
          year: num.optional(),
        }),
      ),
      comments: z.array(
        z.looseObject({
          id,
          author: str,
          message: str,
          reviewerProfile: reviewer.optional(),
          reactions: z
            .array(z.looseObject({ emoji: str, users: strings }))
            .optional(),
        }),
      ),
      replications: z.array(
        z.looseObject({
          researcher: str,
          outcomeConfirmed: flag,
          effectSize: num.optional(),
          notes: str.optional(),
        }),
      ),
      predictions: z.array(
        z.looseObject({
          predictorName: str,
          predictedOutcome: str,
          lockedAt: str,
        }),
      ),
      privateInvitations: z.array(z.looseObject({ email: str, status: str })),
      changeHistory: z.array(
        z.looseObject({ author: str, action: str, timestamp: str }),
      ),
      methodVersions: z.array(z.looseObject({ content: str, version: num })),
      realWorldImpact: z.looseObject({
        impactTypes: strings,
        impactUrl: link.optional(),
        description: str.optional(),
      }),
      metaAnalysis: z.looseObject({
        totalReplications: num,
        successfulReplications: num,
        replicationRate: num,
        meanEffectSize: num,
        confidenceInterval: z.looseObject({ lower: num, upper: num }),
        varianceAnalysis: z.looseObject({
          standardDeviation: num,
          variance: num,
          heterogeneityIndex: num,
        }),
        failureConditions: strings,
        strengthOfEvidence: str,
      }),
    })
    .partial().shape,
});
const notebook = z.looseObject({
  id,
  hypothesisId: id,
  title: str,
  createdAt: str,
  updatedAt: str,
  cells: z.array(
    z.looseObject({ id, language: z.enum(["markdown", "code"]), content: str }),
  ),
});
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((r) => r.id)).size === rows.length;
const schema = z.strictObject({
  hypotheses_v1: z.array(study).refine(unique),
  notebooks_v1: z.array(notebook).refine(unique),
  collaboration_requests_v1: z.array(
    z.looseObject({
      id,
      hypothesisId: id,
      requester: str,
      topic: str,
      status: str,
    }),
  ),
  reviewer_profiles_v1: z.array(reviewer),
  predictor_profiles_v1: z.record(
    str,
    z.looseObject({
      name: str,
      totalPredictions: num,
      correctPredictions: num,
      accuracyScore: num,
    }),
  ),
});
const file = z.strictObject({
  format: z.literal("Hypothesis"),
  version: z.literal(1),
  savedAt: z.iso.datetime(),
  records: schema,
});
export type Backup = z.infer<typeof file>;
const keys = Object.keys(schema.shape) as (keyof Backup["records"])[];
export function snapshot(store: Storage) {
  return Object.fromEntries(keys.map((k) => [k, store.getItem(k)]));
}
export function exportBackup(store: Storage) {
  const raw = snapshot(store);
  return file.parse({
    format: "Hypothesis",
    version: 1,
    savedAt: new Date().toISOString(),
    records: Object.fromEntries(
      keys.map((k) => [
        k,
        JSON.parse(raw[k] ?? (k === "predictor_profiles_v1" ? "{}" : "[]")),
      ]),
    ),
  });
}
export function parseBackup(text: string) {
  try {
    return file.parse(
      JSON.parse(text, (key, v) => {
        if (["__proto__", "constructor", "prototype"].includes(key))
          throw Error();
        return v;
      }),
    );
  } catch {
    throw Error(
      "Invalid or incompatible Hypothesis backup. No records changed.",
    );
  }
}
export function restore(
  store: Storage,
  data: Backup,
  before: ReturnType<typeof snapshot>,
) {
  const { records } = file.parse(data);
  if (keys.some((k) => store.getItem(k) !== before[k]))
    throw Error("Research changed since preview. Select the file again.");
  const writes = keys
    .map((k) => ({ k, value: JSON.stringify(records[k]) }))
    .sort(
      (a, b) =>
        a.value.length -
        (before[a.k]?.length || 0) -
        (b.value.length - (before[b.k]?.length || 0)),
    );
  const applied: typeof keys = [];
  try {
    for (const { k, value } of writes) {
      store.setItem(k, value);
      applied.push(k);
    }
  } catch {
    for (const k of applied.reverse()) {
      const old = before[k];
      if (old === null) store.removeItem(k);
      else store.setItem(k, old);
    }
    throw Error(
      "Restore failed. Check available space. Earlier records were retained.",
    );
  }
}
