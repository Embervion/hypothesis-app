"use client";
import { useEffect, useState } from "react";
import { db, endpoint, publicKey } from "./client";
import { useAccount } from "./provider";
import { ResearchCloud } from "./research";
import "./style.css";

export default function AccountPage() {
  const { user, locked, recovery, finish, pending } = useAccount();
  const [mode, change] = useState("Sign in"),
    [message, say] = useState(""),
    [busy, working] = useState(false);
  const [providers, show] = useState<("google" | "apple")[]>([]);
  useEffect(() => {
    if (user) return;
    fetch(endpoint + "/auth/v1/settings", { headers: { apikey: publicKey } })
      .then((res) => res.json())
      .then((v) =>
        show((["google", "apple"] as const).filter((p) => v.external?.[p])),
      )
      .catch(() => {});
  }, [user]);
  async function run(job: () => Promise<void>) {
    if (busy) return;
    working(true);
    say("");
    try {
      await job();
    } catch (e) {
      say(e instanceof Error ? e.message : "Request failed. Please try again.");
    } finally {
      working(false);
    }
  }
  const redirect = () => location.origin + "/account/";
  const reset = mode === "Reset password";
  return (
    <main className="account">
      <h1>{user ? "Research account" : "Sign in to Hypothesis"}</h1>
      {!user ? (
        <>
          <p>
            Use a private cloud workspace or keep working as a guest. Your guest
            studies stay on this device unless you import them.
          </p>
          <section className="login">
            <div className="grouping">
              {["Sign in", "Create account", "Reset password"].map((label) => (
                <button
                  key={label}
                  aria-pressed={label === mode}
                  onClick={() => {
                    change(label);
                    say("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <form
              key={mode}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  email = String(f.get("email")).trim(),
                  password = String(f.get("password"));
                void run(async () => {
                  if (reset) {
                    const { error } = await db.auth.resetPasswordForEmail(
                      email,
                      { redirectTo: redirect() + "?reset=1" },
                    );
                    if (error) throw error;
                    say(
                      "If registered, check your inbox. Open the link in this browser.",
                    );
                    return;
                  }
                  if (mode === "Create account") {
                    const { error, data } = await db.auth.signUp({
                      email,
                      password,
                      options: { emailRedirectTo: redirect() },
                    });
                    if (error) throw error;
                    if (!data.session)
                      say(
                        "Check your email for a confirmation link. Open it in this browser, then sign in.",
                      );
                    return;
                  }
                  const { error } = await db.auth.signInWithPassword({
                    email,
                    password,
                  });
                  if (error) throw error;
                });
              }}
            >
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
              </label>
              {!reset && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={
                      mode === "Sign in" ? "current-password" : "new-password"
                    }
                    required
                    minLength={mode === "Create account" ? 12 : 1}
                    placeholder={
                      mode === "Create account" ? "At least 12 characters" : ""
                    }
                  />
                </label>
              )}
              <button className="primary" disabled={busy}>
                {reset ? "Send reset email" : mode}
              </button>
            </form>
            {!reset &&
              providers.map((provider) => (
                <button
                  key={provider}
                  onClick={() =>
                    run(async () => {
                      const { error } = await db.auth.signInWithOAuth({
                        provider,
                        options: { redirectTo: redirect() },
                      });
                      if (error) throw error;
                    })
                  }
                >
                  Continue with {provider === "google" ? "Google" : "Apple"}
                </button>
              ))}
          </section>
        </>
      ) : (
        <>
          <div className="grouping">
            <span>{user.email}</span>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (
                    pending() &&
                    !confirm("Unsaved changes will be lost. Sign out anyway?")
                  )
                    return;
                  const { error } = await db.auth.signOut({ scope: "local" });
                  if (error) throw error;
                })
              }
            >
              Sign out
            </button>
          </div>
          {locked || recovery ? (
            <section>
              <h2>{locked ? "Verify sign-in" : "Choose a new password"}</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = String(
                    new FormData(e.currentTarget).get("value"),
                  );
                  void run(async () => {
                    if (locked) {
                      const { data, error } = await db.auth.mfa.listFactors();
                      if (error || !data.totp.length)
                        throw Error("No verified authenticator found.");
                      const check = await db.auth.mfa.challengeAndVerify({
                        factorId: data.totp[0].id,
                        code: value,
                      });
                      if (check.error) throw check.error;
                      if (recovery) {
                        location.replace(redirect() + "?reset=1");
                        return;
                      }
                    } else {
                      const { error } = await db.auth.updateUser({
                        password: value,
                      });
                      if (error) throw error;
                    }
                    finish();
                  });
                }}
              >
                <label>
                  {locked ? "Authenticator code" : "New password"}
                  <input
                    name="value"
                    type={locked ? "text" : "password"}
                    minLength={locked ? 6 : 12}
                    autoComplete={locked ? "one-time-code" : "new-password"}
                    required
                  />
                </label>
                <button disabled={busy}>Continue</button>
              </form>
            </section>
          ) : (
            <ResearchCloud key={user.id} uid={user.id} />
          )}
        </>
      )}
      <p role="status">{message}</p>
    </main>
  );
}
