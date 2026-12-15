export const hintKey = "hypothesis.masked-login.v1";
export function maskEmail(email: string) {
  const [user, domain] = email.trim().split("@");
  if (!user || !domain) return "";
  const parts = domain.split(".");
  return (
    user.slice(0, 1) +
    "•••@" +
    parts[0].slice(0, 1) +
    "•••" +
    (parts.length > 1 ? "." + parts.at(-1) : "")
  );
}
export function matchingPassword(a: string, b: string) {
  if (a.length < 12)
    throw Error("Choose a password of at least 12 characters.");
  if (a !== b) throw Error("The passwords do not match.");
  return a;
}

export function validateEmail(address: string) {
  if (!/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(address.trim())) {
    throw Error(
      "Check the email address. Include a dot after the domain name, as in name@example.com.",
    );
  }
}

export function emailLimit(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; message?: string };
  return (
    e.code === "over_email_send_rate_limit" ||
    /email rate limit exceeded/i.test(e.message || "")
  );
}

export const emailWait =
  "The email service has reached its sending limit. No new email was sent. Wait up to an hour before requesting another link. You can still sign in with an existing password.";
