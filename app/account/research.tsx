"use client";
import { useState, useEffect } from "react";
import { db } from "./client";
import { useAccount } from "./provider";
import { exportBackup, restore, snapshot } from "../backup";
import { workspace } from "../workspace";
import { Contact } from "./contact";
import { Billing } from "./billing";
import { Rooms } from "./rooms";

export type Run = (action: () => Promise<void>) => void;
export function check(error: { message: string } | null) {
  if (error) throw Error(error.message);
}
export function ResearchCloud({ uid }: { uid: string }) {
  const [tab, choose] = useState("Profile"),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const [profile, load] = useState<{
    display_name: string;
    affiliation: string;
    interests: string;
  } | null>(null);
  const [ready, setReady] = useState(false);
  const { pending } = useAccount();
  async function run(job: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await job();
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not complete request.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).has("study"))
      choose("Shared studies");
    if (new URLSearchParams(location.search).has("billing")) choose("Billing");
    db.from("research_profiles")
      .select("*")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          say(error.message);
          return;
        }
        load(data);
        setReady(true);
      });
  }, [uid]);
  return (
    <>
      <div className="grouping">
        {[
          "Profile",
          "Shared studies",
          "Private files",
          "Import",
          "Security",
          "Billing",
        ].map((t) => (
          <button
            key={t}
            disabled={busy}
            aria-pressed={t === tab}
            onClick={() => {
              choose(t);
              say("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <p role="status">{message}</p>
      <fieldset disabled={busy}>
        {tab === "Billing" && <Billing />}
        {tab === "Profile" && ready && (
          <section>
            <h2>Researcher profile</h2>
            <p>
              Your profile is visible to the owners and individual researchers
              you collaborate with. Your email stays private.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(async () => {
                  const values = {
                    id: uid,
                    display_name: String(f.get("name")).trim(),
                    affiliation: String(f.get("affiliation")).trim(),
                    interests: String(f.get("interests")).trim(),
                  };
                  const { error } = await db
                    .from("research_profiles")
                    .upsert(values);
                  check(error);
                  load(values);
                  say("Profile saved.");
                });
              }}
            >
              <label>
                Display name
                <input
                  required
                  maxLength={80}
                  name="name"
                  defaultValue={profile?.display_name}
                />
              </label>
              <label>
                Affiliation
                <input
                  name="affiliation"
                  maxLength={160}
                  defaultValue={profile?.affiliation}
                />
              </label>
              <label>
                Research interests
                <textarea
                  name="interests"
                  maxLength={600}
                  defaultValue={profile?.interests}
                />
              </label>
              <button className="primary">Save profile</button>
            </form>
            {profile && (
              <p>
                Share your researcher ID with a study owner to request access.{" "}
                <code>{uid}</code>{" "}
                <button
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(uid);
                      say("ID copied.");
                    })
                  }
                >
                  Copy ID
                </button>
              </p>
            )}
          </section>
        )}
        {tab === "Shared studies" &&
          (profile ? (
            <Rooms uid={uid} run={run} />
          ) : (
            <p>Save your researcher profile first to share or join a study.</p>
          ))}
        {tab === "Import" && (
          <section>
            <h2>Copy device research to this account</h2>
            <p>
              This includes all guest studies, private records, attachments,
              notebooks, collections and local activity on this browser. Only
              import research that belongs to you. The original stays on this
              device.
            </p>
            <button
              onClick={() =>
                run(async () => {
                  if (pending())
                    throw Error("Wait for the current save to finish.");
                  const data = exportBackup(localStorage);
                  if (
                    !Object.values(data.records).some(
                      (v) => Object.keys(v).length,
                    )
                  )
                    throw Error("There is no guest research on this device.");
                  const current = exportBackup(workspace());
                  if (
                    Object.values(current.records).some(
                      (v) => Object.keys(v).length,
                    )
                  )
                    throw Error(
                      "Import requires an empty cloud workspace to avoid overwriting research. Use Profile to back up or restore a workspace.",
                    );
                  if (
                    !confirm(
                      "Copy " +
                        data.records.hypotheses_v1.length +
                        " guest studies and " +
                        data.records.notebooks_v1.length +
                        " notebooks to this account?",
                    )
                  )
                    return;
                  restore(workspace(), data, snapshot(workspace()));
                  window.dispatchEvent(new Event("pageshow"));
                  say(
                    "Copied into your workspace. Check the cloud save status before leaving.",
                  );
                })
              }
            >
              Import guest workspace
            </button>
          </section>
        )}
        {tab === "Security" && (
          <>
            <Contact run={run} />
            <Security run={run} />
          </>
        )}
        {tab === "Private files" && <Files run={run} uid={uid} />}
      </fieldset>
    </>
  );
}
function Files({ uid, run }: { uid: string; run: Run }) {
  const storage = db.storage.from("research-files");
  const [names, set] = useState<string[]>([]),
    [error, fail] = useState("");
  async function refresh() {
    const all: string[] = [];
    for (;;) {
      const { data, error } = await storage.list(uid, {
        limit: 100,
        offset: all.length,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) {
        fail(error.message);
        return;
      }
      all.push(...data.map((d) => d.name));
      if (data.length < 100) break;
    }
    set(all);
    fail("");
  }
  useEffect(() => {
    void refresh();
  }, [uid]);
  return (
    <section>
      <h2>Private files</h2>
      <p>
        Up to 32 MB each. Only you can access these files. They are separate
        from study sharing and workspace backups.
      </p>
      <label>
        Upload a file
        <input
          type="file"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            run(async () => {
              if (file.size > 33554432)
                throw Error("Choose a file up to 32 MB.");
              const name =
                crypto.randomUUID() +
                "-" +
                file.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
              const { error } = await storage.upload(uid + "/" + name, file, {
                contentType: "application/octet-stream",
              });
              check(error);
              await refresh();
            });
          }}
        />
      </label>
      <p role="alert">{error}</p>
      {names.map((n) => (
        <div key={n} className="grouping">
          <strong>{n.slice(37)}</strong>
          <button
            onClick={() =>
              run(async () => {
                const { data, error } = await storage.download(uid + "/" + n);
                if (error) throw error;
                const a = document.createElement("a");
                a.href = URL.createObjectURL(data);
                a.download = n.slice(37);
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              })
            }
          >
            Download
          </button>
          <button
            onClick={() =>
              run(async () => {
                if (!confirm("Permanently delete " + n.slice(37) + "?")) return;
                const { error } = await storage.remove([uid + "/" + n]);
                check(error);
                await refresh();
              })
            }
          >
            Delete
          </button>
        </div>
      ))}
    </section>
  );
}
function Security({ run }: { run: Run }) {
  const [factor, set] = useState<{ id: string; qr?: string } | null>(null),
    [ready, loaded] = useState(false);
  useEffect(() => {
    db.auth.mfa.listFactors().then(({ data }) => {
      if (data) {
        set(data.totp[0] || null);
        loaded(true);
      }
    });
  }, []);
  return (
    <section>
      <h2>Two-factor authentication</h2>
      <p>
        Use a six-digit code from an authenticator app for each new sign-in.
      </p>
      {ready &&
        (!factor ? (
          <button
            onClick={() =>
              run(async () => {
                const { data: list } = await db.auth.mfa.listFactors();
                for (const f of list?.all || [])
                  if (f.factor_type === "totp" && f.status === "unverified")
                    await db.auth.mfa.unenroll({ factorId: f.id });
                const { data, error } = await db.auth.mfa.enroll({
                  factorType: "totp",
                });
                if (error) throw error;
                set({ id: data.id, qr: data.totp.qr_code });
              })
            }
          >
            Set up authenticator
          </button>
        ) : factor.qr ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const code = String(new FormData(e.currentTarget).get("code"));
              run(async () => {
                const { error } = await db.auth.mfa.challengeAndVerify({
                  factorId: factor.id,
                  code,
                });
                check(error);
                set({ id: factor.id });
              });
            }}
          >
            <img
              alt="Scan with your authenticator"
              width="200"
              src={factor.qr}
            />
            <label>
              Authenticator code
              <input
                name="code"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
              />
            </label>
            <button>Verify and enable</button>
          </form>
        ) : (
          <>
            <p>Two-factor authentication is active.</p>
            <button
              onClick={() =>
                run(async () => {
                  if (!confirm("Remove this authenticator?")) return;
                  const { error } = await db.auth.mfa.unenroll({
                    factorId: factor.id,
                  });
                  check(error);
                  set(null);
                })
              }
            >
              Remove authenticator
            </button>
          </>
        ))}
    </section>
  );
}
