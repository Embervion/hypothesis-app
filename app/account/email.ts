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
