"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { request } from "./plan";
import { useAccount } from "./provider";

type Access = "guest" | "checking" | "free" | "offline" | "pro";
export function usePro(): Access {
  const { user } = useAccount();
  const uid = user?.id;
  const [checked, set] = useState<{ uid: string; access: Access }>();
  useEffect(() => {
    if (!uid) return;
    let stopped = false,
      pending = false;
    async function refresh() {
      if (pending || !uid || document.hidden) return;
      pending = true;
      let access: Access = "offline";
      try {
        const status = await request("status");
        if (status.sandbox === true && status.account === uid) {
          access = status.pro === true ? "pro" : "free";
        }
      } catch {
        /* Keep local tools available when offline. */
      }
      if (!stopped) set({ uid, access });
      pending = false;
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [uid]);
  return !uid ? "guest" : checked?.uid === uid ? checked.access : "checking";
}
export function PlanNotice({ access }: { access: Access }) {
  if (access === "checking") return <p role="status">Checking plan…</p>;
  return (
    <p className="scope-note">
      {access === "offline"
        ? "Plan verification unavailable. Free tools remain available."
        : "Pro is required to use this tool on your own studies."}{" "}
      <Link className="analysisLink" href="/account/?billing=plans">
        {access === "guest" ? "Sign in to check your plan" : "View billing"}
      </Link>
    </p>
  );
}
