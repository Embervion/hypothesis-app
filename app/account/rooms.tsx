"use client";
import { useState, useEffect, useRef } from "react";
import { db } from "./client";
import { readStudies } from "../workspace";
import type { Study } from "../integrity";
import type { Run } from "./research";
type Room = {
  id: string;
  title: string;
  claim: string;
  method: string;
  version: number;
  owner_id: string;
};
type Member = { room_id: string; researcher_id: string; access: string };
type Note = { id: string; body: string; author_id: string; created_at: string };
export function Rooms({ uid, run }: { uid: string; run: Run }) {
  const studies = readStudies<Study & { id: string }>();
  const [rooms, setRooms] = useState<Room[]>([]),
    [id, open] = useState(""),
    [members, setMembers] = useState<Member[]>([]),
    [notes, setNotes] = useState<Note[]>([]),
    [names, setNames] = useState<Record<string, string>>({}),
    [error, fail] = useState("");
  const tick = useRef(0);
  const room = rooms.find((r) => r.id === id),
    owner = room?.owner_id === uid;
  const list = members.filter((m) => m.room_id === id);
  const post =
    owner ||
    list.some((m) => m.researcher_id === uid && m.access === "contributor");
  async function refresh() {
    const seq = ++tick.current;
    const [r, m, p, n] = await Promise.all([
      db
        .from("study_rooms")
        .select("*")
        .order("created_at", { ascending: false }),
      db.from("study_members").select("*"),
      db.from("research_profiles").select("id,display_name"),
      id
        ? db
            .from("study_notes")
            .select("*")
            .eq("room_id", id)
            .order("created_at", { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (seq !== tick.current) return;
    if (r.error || m.error || p.error || n.error) {
      fail("Unable to refresh. Check the connection and retry.");
      setRooms([]);
      setNotes([]);
      return;
    }
    fail("");
    setRooms(r.data);
    setMembers(m.data);
    setNames(Object.fromEntries(p.data.map((x) => [x.id, x.display_name])));
    setNotes(n.data);
  }
  useEffect(() => {
    setNotes([]);
    void refresh();
    const timer = setInterval(refresh, 30000);
    const channel = id
      ? db
          .channel("notes-" + id)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "study_notes",
              filter: "room_id=eq." + id,
            },
            () => void refresh(),
          )
          .subscribe()
      : null;
    return () => {
      tick.current++;
      clearInterval(timer);
      if (channel) void db.removeChannel(channel);
    };
  }, [id]);
  function manage(member: string, role: string) {
    run(async () => {
      const table = db.from("study_members");
      const { error } = await (
        role ? table.update({ access: role }) : table.delete()
      )
        .eq("room_id", id)
        .eq("researcher_id", member);
      if (error) throw error;
      await refresh();
    });
  }
  return (
    <>
      <section>
        <h2>Share a study snapshot</h2>
        <p>
          Only the title, claim, method and version are copied. Files, evidence,
          raw data and notebooks stay private. Later edits do not change this
          snapshot.
        </p>
        {studies.length ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("study");
              const study = studies.find((s) => s.id === value);
              if (!study) return;
              run(async () => {
                const { title, claim, method } = study;
                const { data, error } = await db
                  .from("study_rooms")
                  .insert({
                    title,
                    claim,
                    method,
                    version: study.integrity?.versions.length || 1,
                  })
                  .select()
                  .single();
                if (error) throw error;
                open(data.id);
              });
            }}
          >
            <label>
              Study
              <select
                name="study"
                defaultValue={
                  new URLSearchParams(location.search).get("study") ||
                  studies[0].id
                }
              >
                {studies.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <button>Create private room</button>
          </form>
        ) : (
          <p>Create a study or import your guest workspace first.</p>
        )}
      </section>
      <section>
        <h2>Shared studies</h2>
        <button onClick={() => void refresh()}>Refresh</button>
        <p role="alert">{error}</p>
        <div className="grouping">
          {rooms.map((r) => (
            <button
              key={r.id}
              aria-pressed={r.id === id}
              onClick={() => open(r.id)}
            >
              {r.title} · v{r.version} ·{" "}
              {r.owner_id === uid ? "Owner" : "Shared with me"}
            </button>
          ))}
        </div>
        {!rooms.length && (
          <p>
            No rooms yet. To join one, give the owner your researcher ID from
            your account profile.
          </p>
        )}
        {room && (
          <div key={id}>
            <h3>{room.title}</h3>
            <p>Owner · {names[room.owner_id] || room.owner_id}</p>
            <strong>Claim</strong>
            <p>{room.claim}</p>
            <strong>Method</strong>
            <p>{room.method}</p>
            {owner && (
              <>
                <h3>Manage access</h3>
                <p>
                  Readers can view the snapshot and notes. Contributors can also
                  add notes. Access takes effect immediately.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      f = new FormData(form);
                    run(async () => {
                      const { error } = await db
                        .from("study_members")
                        .insert({
                          room_id: id,
                          researcher_id: String(f.get("id")).trim(),
                          access: f.get("access"),
                        });
                      if (error)
                        throw Error(
                          "Check the researcher ID and make sure the profile exists and is not already a member.",
                        );
                      form.reset();
                      await refresh();
                    });
                  }}
                >
                  <label>
                    Researcher ID
                    <input
                      required
                      name="id"
                      placeholder="Paste researcher ID"
                    />
                  </label>
                  <label>
                    Permission
                    <select name="access">
                      <option value="reader">Reader</option>
                      <option value="contributor">Contributor</option>
                    </select>
                  </label>
                  <button>Grant access</button>
                </form>
                {list.map((m) => (
                  <div key={m.researcher_id} className="grouping">
                    <span>
                      {names[m.researcher_id]} · {m.researcher_id}
                    </span>
                    <select
                      aria-label={"Access for " + m.researcher_id}
                      value={m.access}
                      onChange={(e) => manage(m.researcher_id, e.target.value)}
                    >
                      <option value="reader">Reader</option>
                      <option value="contributor">Contributor</option>
                    </select>
                    <button onClick={() => manage(m.researcher_id, "")}>
                      Revoke
                    </button>
                  </div>
                ))}
                <button
                  onClick={() =>
                    run(async () => {
                      if (
                        !confirm(
                          "Delete this shared snapshot and its notes for everyone? The original study will remain.",
                        )
                      )
                        return;
                      const { error } = await db
                        .from("study_rooms")
                        .delete()
                        .eq("id", id);
                      if (error) throw error;
                      open("");
                    })
                  }
                >
                  Delete room
                </button>
              </>
            )}
            <h3>Research notes</h3>
            <p>Latest 100 notes. Everyone in this room can read them.</p>
            {post && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget,
                    body = String(new FormData(form).get("note")).trim();
                  if (!body) return;
                  run(async () => {
                    const { error } = await db
                      .from("study_notes")
                      .insert({ room_id: id, body });
                    if (error) throw error;
                    form.reset();
                    await refresh();
                  });
                }}
              >
                <label>
                  New shared note
                  <textarea required maxLength={6000} name="note" />
                </label>
                <button>Post note</button>
              </form>
            )}
            {notes.map((n) => (
              <article key={n.id}>
                <strong>
                  {names[n.author_id] ||
                    "Researcher " + n.author_id.slice(0, 8)}
                </strong>{" "}
                · {new Date(n.created_at).toLocaleString()}
                <p>{n.body}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
