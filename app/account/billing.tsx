"use client";
import { useEffect, useState } from "react";
import { db } from "./client";
type State = {
  sandbox: true;
  pro: boolean;
  customer: boolean;
  status: string;
  canceling: boolean;
};
async function request(action: string, body = {}) {
  const { data } = await db.auth.getSession();
  if (!data.session) throw Error("Sign in again to access billing.");
  const res = await fetch("/api/billing/" + action, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + data.session.access_token,
    },
    body: JSON.stringify(body),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || !result)
    throw Error(
      result?.error ||
        "Checkout is offline in this preview. All workspace tools remain available.",
    );
  return result;
}
export function Billing() {
  const [state, set] = useState<State>(),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const [audience, pick] = useState("individual"),
    [interval, select] = useState("month");
  const outcome = new URLSearchParams(location.search).get("billing");
  async function update() {
    wait(true);
    say("");
    try {
      const status = await request("status");
      if (status.sandbox !== true)
        throw Error("Only test billing is supported.");
      set(status);
    } catch (e) {
      say(String(e instanceof Error ? e.message : e));
      set(undefined);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void update();
  }, []);
  async function navigate(action: "portal" | "checkout") {
    wait(true);
    say("");
    try {
      const data = await request(action, { audience, interval });
      const dest = new URL(data.url);
      if (
        dest.origin !==
        (action === "portal"
          ? "https://billing.stripe.com"
          : "https://checkout.stripe.com")
      )
        throw Error("Unexpected billing destination.");
      location.assign(dest.href);
    } catch (e) {
      say(e instanceof Error ? e.message : "Unable to connect to Stripe.");
      wait(false);
    }
  }
  return (
    <section>
      <h2>Billing sandbox</h2>
      <p>
        Test subscriptions only. No real charges. All research tools remain
        available while we evaluate pricing.
      </p>
      <details>
        <summary>Proposed plans and features</summary>
        <p>
          <strong>Free</strong> · Existing research tools, templates, history,
          descriptive statistics, PDF reports, citations, backups, sync and
          private study rooms.
        </p>
        <p>
          <strong>Pro preview</strong> · Experiment designer, regression,
          one-way ANOVA, hypothesis maps and manuscript drafts. Available to
          everyone during testing.
        </p>
        <p>
          <strong>Organization roadmap</strong> · Shared seats, administration,
          assignments and formal peer reviews are planned. Business checkout
          below tests one account only.
        </p>
      </details>
      {outcome === "cancel" && <p>Checkout canceled.</p>}
      {outcome === "success" && !state?.pro && (
        <p>Waiting for Stripe confirmation. Refresh status shortly.</p>
      )}
      <p role="status">
        {message ||
          (!state
            ? "Checking billing…"
            : state.pro
              ? "Pro test subscription · " +
                (state.canceling
                  ? "Cancels at the end of the period"
                  : state.status)
              : "No active Pro subscription · " + state.status)}
      </p>
      <button disabled={busy} onClick={update}>
        Refresh status
      </button>
      {state?.customer && (
        <button disabled={busy} onClick={() => navigate("portal")}>
          Manage subscription
        </button>
      )}
      {!state?.pro && (
        <fieldset disabled={busy}>
          <label>
            Purchase for
            <select value={audience} onChange={(e) => pick(e.target.value)}>
              <option value="individual">
                Individual researcher · personal use
              </option>
              <option value="organization">Organization · business use</option>
            </select>
          </label>
          <label>
            Billing frequency
            <select value={interval} onChange={(e) => select(e.target.value)}>
              <option value="month">$9 monthly</option>
              <option value="year">$90 yearly · save $18</option>
            </select>
          </label>
          <p>
            One researcher. Prices include applicable tax. Renews{" "}
            {interval === "year" ? "annually" : "monthly"} until canceled.
          </p>
          <button
            disabled={!state || busy}
            className="primary"
            onClick={() => navigate("checkout")}
          >
            Open Stripe test checkout
          </button>
        </fieldset>
      )}
    </section>
  );
}
