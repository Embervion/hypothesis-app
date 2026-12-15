"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { db } from "./client";
import { syncWorkspace } from "./sync";
import { selectWorkspace } from "../workspace";
import { parseBackup } from "../backup";

type Account = {
  user: User | null;
  locked: boolean;
  recovery: boolean;
  finish: () => void;
  pending: () => boolean;
};
const context = createContext<Account>({
  user: null,
  locked: false,
  recovery: false,
  finish: () => {},
  pending: () => false,
});
export const useAccount = () => useContext(context);
export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, set] = useState<{
    user: User | null;
    locked: boolean;
    recovery: boolean;
  } | null>(null);
  const [message, status] = useState(""),
    [error, fail] = useState(false);
  const sync = useRef<ReturnType<typeof syncWorkspace> | null>(null);
  const path = usePathname();
  useEffect(() => {
    let generation = 0,
      id: string | undefined,
      disposed = false;
    async function open(user: User | null, recovery: boolean) {
      if (disposed) return;
      const seq = ++generation;
      id = user?.id || "guest";
      sync.current?.stop();
      sync.current = null;
      selectWorkspace();
      set(null);
      fail(false);
      status("");
      if (!user) {
        set({ user, locked: false, recovery: false });
        return;
      }
      try {
        const { data: aal, error } =
          await db.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error || !aal) throw error;
        if (seq !== generation) return;
        const locked = aal.nextLevel === "aal2" && aal.currentLevel !== "aal2";
        if (locked || recovery) {
          set({ user, locked, recovery });
          return;
        }
        const { data, error: readError } = await db
          .from("research_workspaces")
          .select("records,revision")
          .eq("owner_id", user.id)
          .maybeSingle();
        if (seq !== generation) return;
        if (readError) throw readError;
        const initial = data
          ? parseBackup(
              JSON.stringify({
                format: "Hypothesis",
                version: 1,
                savedAt: new Date().toISOString(),
                records: data.records,
              }),
            ).records
          : undefined;
        const active = syncWorkspace(
          initial,
          data?.revision || 0,
          async (records, revision) => {
            const table = db.from("research_workspaces");
            const result = await (
              revision
                ? table
                    .update({ records, revision: revision + 1 })
                    .eq("owner_id", user.id)
                    .eq("revision", revision)
                : table.insert({ records, owner_id: user.id })
            )
              .select("revision")
              .maybeSingle();
            if (result.error || !result.data)
              throw Error(
                !result.data && (!result.error || result.error.code === "23505")
                  ? "Newer cloud edits exist. Export your draft in Profile, then reload."
                  : "Cloud save failed. Check connectivity or workspace size.",
              );
          },
          status,
        );
        sync.current = active;
        selectWorkspace(active.store);
        status("Saved");
        set({ user, locked: false, recovery: false });
      } catch {
        if (seq === generation) fail(true);
      }
    }
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "USER_UPDATED" && s && s.user.id === id) {
        set((prev) =>
          prev && prev.user?.id === s.user.id
            ? { ...prev, user: s.user }
            : prev,
        );
        return;
      }
      const recovery =
        event === "PASSWORD_RECOVERY" ||
        (event === "INITIAL_SESSION" &&
          new URLSearchParams(location.search).has("reset"));
      if (event === "MFA_CHALLENGE_VERIFIED") return;
      if (id !== (s?.user.id || "guest") || recovery)
        setTimeout(() => void open(s?.user ?? null, recovery), 0);
    });
    const warn = (e: BeforeUnloadEvent) => {
      if (sync.current?.pending()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      disposed = true;
      generation++;
      data.subscription.unsubscribe();
      sync.current?.stop();
      selectWorkspace();
      window.removeEventListener("beforeunload", warn);
    };
  }, []);
  if (error)
    return (
      <main className="account">
        Could not load the private workspace.{" "}
        <button onClick={() => location.reload()}>Retry</button>{" "}
        <button onClick={() => db.auth.signOut({ scope: "local" })}>
          Sign out
        </button>
      </main>
    );
  if (!session)
    return (
      <div className="accountLoading" role="status">
        Opening Hypothesis…
      </div>
    );
  const blocked = session.locked || session.recovery;
  return (
    <context.Provider
      value={{
        ...session,
        finish: () => location.replace("/account/"),
        pending: () => !!sync.current?.pending(),
      }}
    >
      <div className="accountBar">
        <div className="frame">
          <span>
            {session.user ? "Cloud workspace" : "Guest · This browser only"}
          </span>
          {message && <span role="status">{message}</span>}
          {message && message !== "Saved" && message !== "Saving…" && (
            <button onClick={() => sync.current?.retry()}>Retry save</button>
          )}
          <Link href="/account">
            {session.user ? "Account & sharing" : "Sign in or create account"} →
          </Link>
        </div>
      </div>
      {blocked && path?.replace(/\/$/, "") !== "/account" ? (
        <main className="account">
          <Link href="/account">Complete account verification</Link>
        </main>
      ) : (
        <div key={session.user?.id || "guest"}>{children}</div>
      )}
    </context.Provider>
  );
}
