import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const project = "https://getglgbyjyxezkwsmlus.supabase.co";
const table = "hypothesis_test_billing";
const response = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const ref = (x) => (typeof x === "string" ? x : x?.id);
const active = (s) => ["active", "trialing"].includes(s);
const plans = ["month", "year"];
function database(env) {
  const admin = createClient(project, env.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return {
    async user(token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user?.email_confirmed_at) return null;
      // Only inspect claims after Supabase has authenticated this exact token.
      const payload = JSON.parse(
        atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      if (
        data.user.factors?.some((f) => f.status === "verified") &&
        payload.aal !== "aal2"
      )
        return null;
      return data.user;
    },
    async find(column, value) {
      const { error, data } = await admin
        .from(table)
        .select("*")
        .eq(column, value)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async create(row) {
      const { error } = await admin
        .from(table)
        .upsert(row, { onConflict: "user_id", ignoreDuplicates: true });
      if (error) throw error;
    },
    async lock(customer) {
      const { data, error } = await admin
        .from(table)
        .update({ lock_until: new Date(Date.now() + 120000).toISOString() })
        .eq("customer_id", customer)
        .lt("lock_until", new Date().toISOString())
        .select("*")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async update(customer, fields) {
      const { error } = await admin
        .from(table)
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("customer_id", customer);
      if (error) throw error;
    },
  };
}
function setup(env) {
  if (
    !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || "") ||
    !env.STRIPE_WEBHOOK_SECRET ||
    !env.SUPABASE_SECRET_KEY ||
    !env.STRIPE_MONTH_PRICE ||
    !env.STRIPE_YEAR_PRICE ||
    !env.STRIPE_ORG_MONTH_PRICE ||
    !env.STRIPE_ORG_YEAR_PRICE
  )
    return null;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 1,
  });
  return { stripe, db: database(env) };
}
const events = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);
async function webhook(request, env, { stripe, db }, prices) {
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(),
      request.headers.get("stripe-signature") || "",
      env.STRIPE_WEBHOOK_SECRET,
      300,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return response({ error: "Invalid webhook signature." }, 400);
  }
  if (event.livemode !== false)
    return response({ error: "Sandbox only." }, 400);
  if (!events.has(event.type)) return response({ received: true });
  const customer = ref(event.data.object.customer);
  if (!customer || !(await db.find("customer_id", customer)))
    return response({ received: true });
  // Re-read the authoritative subscription on every delivery, including replays.
  const subs = await stripe.subscriptions.list({
    customer,
    status: "all",
    limit: 100,
  });
  const match = subs.data.filter(
    (s) =>
      !s.livemode &&
      s.metadata?.app === "hypothesis" &&
      s.items.data.some((i) => Object.values(prices).includes(i.price.id)),
  );
  const sub = match.find((s) => active(s.status)) || match[0];
  const price = sub?.items.data.find((i) =>
    Object.values(prices).includes(i.price.id),
  )?.price.id;
  await db.update(customer, {
    status: sub?.status || "none",
    price_id: price || null,
    subscription_id: sub?.id || null,
    cancel_at_period_end: !!sub?.cancel_at_period_end,
  });
  return response({ received: true });
}
export async function billing(request, env, dependencies = setup) {
  const url = new URL(request.url),
    action = url.pathname.split("/").at(-1);
  if (request.method !== "POST")
    return response({ error: "POST required" }, 405);
  const prices = {
    individual_month: env.STRIPE_MONTH_PRICE,
    individual_year: env.STRIPE_YEAR_PRICE,
    organization_month: env.STRIPE_ORG_MONTH_PRICE,
    organization_year: env.STRIPE_ORG_YEAR_PRICE,
  };
  try {
    const service = dependencies(env);
    if (!service)
      return response({ error: "Sandbox billing is not connected." }, 503);
    if (action === "webhook")
      return await webhook(request, env, service, prices);
    if (!["status", "checkout", "portal"].includes(action))
      return response({}, 404);
    if (request.headers.get("Origin") !== url.origin) return response({}, 403);
    const { db, stripe } = service;
    const token = request.headers
      .get("Authorization")
      ?.match(/^Bearer (\S+)$/)?.[1];
    const user = token && (await db.user(token));
    if (!user)
      return response({ error: "Sign in with a verified account." }, 401);
    let row = await db.find("user_id", user.id);
    const back = url.origin + "/account/?billing=";
    if (action === "status") {
      let pro = false;
      if (row?.subscription_id && active(row.status) && Object.values(prices).includes(row.price_id)) {
        const sub = await stripe.subscriptions.retrieve(row.subscription_id);
        pro = sub.livemode === false && ref(sub.customer) === row.customer_id &&
          sub.metadata?.app === "hypothesis" && active(sub.status) &&
          sub.items.data.some(item => item.price.id === row.price_id);
      }
      return response({
        account: user.id,
        sandbox: true,
        pro,
        status: row?.status || "none",
        customer: !!row,
        canceling: !!row?.cancel_at_period_end,
      });
    }
    if (action === "portal") {
      if (!row) return response({ error: "No billing customer yet." }, 404);
      const portal = await stripe.billingPortal.sessions.create({
        customer: row.customer_id,
        return_url: back + "portal",
      });
      return response({ url: portal.url });
    }
    const body = await request.json().catch(() => null);
    if (
      !plans.includes(body?.interval) ||
      !["individual", "organization"].includes(body?.audience)
    )
      return response({ error: "Choose a billing interval." }, 400);
    const { interval, audience } = body;
    const price = await stripe.prices.retrieve(
      prices[audience + "_" + interval],
    );
    if (
      price.livemode ||
      !price.active ||
      price.tax_behavior !== "inclusive" ||
      price.currency !== "usd" ||
      price.unit_amount !== (interval === "month" ? 900 : 9000) ||
      price.recurring?.interval !== interval ||
      price.recurring.interval_count !== 1
    )
      throw Error("Price mismatch");
    if (!row) {
      const customer = await stripe.customers.create(
        {
          email: user.email,
          metadata: { app: "hypothesis", user_id: user.id },
        },
        { idempotencyKey: "hypothesis-user-" + user.id },
      );
      await db.create({ user_id: user.id, customer_id: customer.id });
      row = await db.find("user_id", user.id);
    }
    const customer = row.customer_id;
    row = await db.lock(customer);
    if (!row)
      return response(
        { error: "A checkout is already starting. Please wait." },
        409,
      );
    try {
      const existing = await stripe.subscriptions.list({
        customer,
        status: "all",
        limit: 100,
      });
      if (
        existing.data.some(
          (s) => !["canceled", "incomplete_expired"].includes(s.status),
        )
      )
        return response(
          { error: "Use Manage subscription to update the existing plan." },
          409,
        );
      if (row.checkout_id && row.checkout_expires > Date.now() / 1000) {
        const previous = await stripe.checkout.sessions.retrieve(
          row.checkout_id,
        );
        if (previous.status === "open") {
          if (
            previous.metadata.interval === interval &&
            previous.metadata.audience === audience
          )
            return response({ url: previous.url });
          await stripe.checkout.sessions.expire(previous.id);
        } else if (previous.status === "complete" && !row.subscription_id)
          return response({ error: "Payment confirmation pending." }, 409);
      }
      const metadata = { app: "hypothesis", interval, audience };
      const session = await stripe.checkout.sessions.create(
        {
          mode: "subscription",
          customer,
          client_reference_id: user.id,
          line_items: [{ price: price.id, quantity: 1 }],
          automatic_tax: { enabled: true },
          billing_address_collection: "required",
          customer_update: { address: "auto" },
          subscription_data: { metadata },
          metadata,
          success_url: back + "success",
          cancel_url: back + "cancel",
        },
        {
          idempotencyKey:
            "hypothesis-" +
            customer +
            "-" +
            (row.checkout_id || "first") +
            "-" +
            interval,
        },
      );
      await db.update(customer, {
        checkout_id: session.id,
        checkout_expires: session.expires_at,
      });
      return response({ url: session.url });
    } finally {
      await db.update(customer, { lock_until: "1970-01-01T00:00:00Z" });
    }
  } catch {
    return response(
      { error: "Billing is temporarily unavailable. Please try again." },
      502,
    );
  }
}
