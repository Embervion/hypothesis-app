"use client";
import { useEffect, useState } from "react";
import { useAccount } from "./provider";
import {
  hintKey,
  maskEmail,
  validateEmail,
  emailLimit,
  emailWait,
} from "./email";
import { db } from "./client";
import type { Run } from "./research";

export function Contact({ run }: { run: Run }) {
  const { user } = useAccount();
  const [saved, save] = useState(""),
    [message, say] = useState("");
  useEffect(() => {
    save(localStorage.getItem(hintKey) || "");
  }, []);
  if (!user?.email) return null;
  const hint = maskEmail(user.email);
  return (
    <section>
      <h2>Sign-in email</h2>
      <p>
        {user.email} ·{" "}
        {user.email_confirmed_at ? "Verified" : "Awaiting confirmation"}
      </p>
      {user.new_email && <p>Confirmation pending for {user.new_email}.</p>}
      <label className="hint">
        <input
          type="checkbox"
          checked={!!saved && saved === hint}
          onChange={(e) => {
            if (e.target.checked) {
              localStorage.setItem(hintKey, hint);
              save(hint);
            } else {
              localStorage.removeItem(hintKey);
              save("");
            }
          }}
        />
        Remember {hint} on this device for “Forgot email?”
      </label>
      <p>Anyone using this browser can see the masked hint after sign-out.</p>
      <details>
        <summary>Change sign-in email</summary>
        <p>
          Keep access to both inboxes until the change is confirmed. Your
          research stays with this account.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              email = String(new FormData(form).get("email")).trim();
            run(async () => {
              say("");
              validateEmail(email);
              if (email.toLowerCase() === user.email?.toLowerCase())
                throw Error("Enter a different email address.");
              const { error } = await db.auth.updateUser(
                { email },
                { emailRedirectTo: location.origin + "/account/" },
              );
              if (emailLimit(error)) throw Error(emailWait);
              if (error) throw error;
              localStorage.removeItem(hintKey);
              save("");
              say(
                "Check both inboxes and follow the confirmation instructions in this browser.",
              );
              form.reset();
            });
          }}
        >
          <label>
            New email address
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <button>Request email change</button>
        </form>
      </details>
      <p role="status">{message}</p>
    </section>
  );
}
export function ForgottenEmail() {
  const [hint, set] = useState("");
  useEffect(() => {
    set(localStorage.getItem(hintKey) || "");
  }, []);
  return (
    <div>
      <h3>Find your sign-in email</h3>
      {hint ? (
        <p>
          Saved on this device · {hint}{" "}
          <button
            onClick={() => {
              localStorage.removeItem(hintKey);
              set("");
            }}
          >
            Forget hint
          </button>
        </p>
      ) : (
        <p>There’s no saved email hint on this device.</p>
      )}
      <p>
        Search your inboxes for the Hypothesis confirmation email or check your
        password manager. If you’re signed in on another device, open Account →
        Security to see or change the address.
      </p>
      <p>
        For privacy, Hypothesis doesn’t reveal email addresses by researcher
        name or ID.
      </p>
    </div>
  );
}
