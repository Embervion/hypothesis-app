import { db } from "./client";
export type State = {
  sandbox: true;
  pro: boolean;
  customer: boolean;
  status: string;
  canceling: boolean;
};
export async function request(action: string, body = {}) {
  const { data } = await db.auth.getSession();
  if (!data.session) throw Error("Sign in again to access billing.");
  const res = await fetch("/api/billing/" + action, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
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
        "Checkout is offline in this preview. Free tools remain available.",
    );
  return result;
}
