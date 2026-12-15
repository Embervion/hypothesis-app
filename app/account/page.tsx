"use client";
import { useEffect, useState } from "react";
import { db, endpoint, publicKey } from "./client";
import { useAccount } from "./provider";
import { ResearchCloud } from "./research";
import "./style.css";
import { ForgottenEmail } from "./contact";
import {
  matchingPassword,
  validateEmail,
  emailLimit,
  emailWait,
} from "./email";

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
      if (emailLimit(e)) {
        delay(60);
        say(emailWait);
        return;
      }
      say(e instanceof Error ? e.message : "Request failed. Please try again.");
    } finally {
      working(false);
    }
  }
  const redirect = () => location.origin + "/account/";
  const reset = mode === "Reset password",
    resend = mode === "Resend verification",
    forgot = mode === "Forgot email";
  const [address, remember] = useState("");
  const [cooldown, delay] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => delay((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  const sending =
    (reset || resend || mode === "Create account") && cooldown > 0;
  function switchMode(next: string) {
    change(next);
    say("");
  }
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
              {["Sign in", "Create account"].map((label) => (
                <button
                  key={label}
                  disabled={busy}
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
            {forgot ? (
              <ForgottenEmail />
            ) : (
              <form
                key={mode}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    email = String(f.get("email")).trim(),
                    password = String(f.get("password"));
                  void run(async () => {
                    if (sending) return;
                    validateEmail(email);
                    if (resend) {
                      const { error } = await db.auth.resend({
                        type: "signup",
                        email,
                        options: { emailRedirectTo: redirect() },
                      });
                      if (error) throw error;
                      delay(60);
                      say(
                        "If confirmation is pending, check your inbox and spam folder. Open the newest link in this browser.",
                      );
                      return;
                    }
                    if (reset) {
                      const { error } = await db.auth.resetPasswordForEmail(
                        email,
                        { redirectTo: redirect() + "?reset=1" },
                      );
                      if (error) throw error;
                      delay(60);
                      say(
                        "If registered, check your inbox. Open the link in this browser.",
                      );
                      return;
                    }
                    if (mode === "Create account") {
                      matchingPassword(password, String(f.get("confirm")));
                      const { error, data } = await db.auth.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: redirect() },
                      });
                      if (error) throw error;
                      if (!data.session) {
                        delay(60);
                        change("Resend verification");
                        say(
                          "Check your email for a confirmation link. Open it in this browser, then sign in.",
                        );
                      }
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
                {reset && <h3>Reset password</h3>}
                {resend && <h3>Verify your email</h3>}
                {mode === "Create account" && (
                  <p>
                    We’ll send a verification link to your email. Open it in
                    this browser before signing in.
                  </p>
                )}
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    value={address}
                    onChange={(e) => remember(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </label>
                {!reset && !resend && (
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
                        mode === "Create account"
                          ? "At least 12 characters"
                          : ""
                      }
                    />
                  </label>
                )}
                {mode === "Create account" && (
                  <label>
                    Confirm password
                    <input
                      name="confirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                    />
                  </label>
                )}
                <button className="primary" disabled={busy || sending}>
                  {sending
                    ? "Please wait " + cooldown + "s"
                    : reset
                      ? "Send reset email"
                      : resend
                        ? "Resend verification email"
                        : mode}
                </button>
              </form>
            )}
            <div className="grouping recoveryLinks">
              {!forgot && (
                <button
                  disabled={busy}
                  onClick={() => switchMode("Forgot email")}
                >
                  Forgot email?
                </button>
              )}
              {!reset && (
                <button
                  disabled={busy}
                  onClick={() => switchMode("Reset password")}
                >
                  Forgot password?
                </button>
              )}
              {!resend && (
                <button
                  disabled={busy}
                  onClick={() => switchMode("Resend verification")}
                >
                  Resend verification
                </button>
              )}
            </div>
            {!reset &&
              !resend &&
              !forgot &&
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
                  const confirmation = new FormData(e.currentTarget).get(
                    "confirm",
                  );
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
                        password: matchingPassword(value, String(confirmation)),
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
                {!locked && (
                  <label>
                    Confirm new password
                    <input
                      name="confirm"
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      required
                    />
                  </label>
                )}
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
