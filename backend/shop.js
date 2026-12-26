import { bundles, hats } from "../src/catalog.js";
export function environment(env) {
  if (!env.RAZORPAY_KEY_SECRET) return "offline";
  if (/^rzp_test_/.test(env.RAZORPAY_KEY_ID)) return "test";
  if (
    env.ALLOW_LIVE_PAYMENTS === "true" &&
    env.MERCHANT_APPROVAL === "confirmed" &&
    /^rzp_live_/.test(env.RAZORPAY_KEY_ID)
  )
    return "live";
  return "offline";
}
const balanceSQL =
  "(SELECT COALESCE(SUM(coins),0) FROM orders WHERE owner=? AND environment=? AND paid=1) - (SELECT COALESCE(SUM(cost),0) FROM wardrobe WHERE owner=? AND environment=?)";
async function gateway(env, path, body) {
  const res = await fetch("https://api.razorpay.com/v1/payment_links" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Payment provider unavailable");
  return res.json();
}
export async function shop(env, who, action, msg, provider = gateway) {
  const db = env.DB,
    mode = environment(env);
  const args = [who, mode];
  async function wallet() {
    const { balance } = await db
      .prepare("SELECT " + balanceSQL + " AS balance")
      .bind(...args, ...args)
      .first();
    const items = (
      await db
        .prepare("SELECT item FROM wardrobe WHERE owner=? AND environment=?")
        .bind(...args)
        .all()
    ).results.map((o) => Number(o.item));
    const pending = (
      await db
        .prepare(
          "SELECT ref,sku FROM orders WHERE owner=? AND environment=? AND paid=0 AND provider_id IS NOT NULL ORDER BY created DESC LIMIT 5",
        )
        .bind(...args)
        .all()
    ).results;
    return { balance, items, mode, pending };
  }
  if (action === "wallet") return wallet();
  if (mode === "offline") return { error: "Checkout is not configured." };
  if (action === "order") {
    const bundle = bundles.find((b) => b.id === msg.sku);
    if (!bundle) return { error: "Unknown pack." };
    const ref = crypto.randomUUID(),
      amount = bundle.price * 100;
    const result = await db
      .prepare(
        "INSERT INTO orders(ref,owner,sku,coins,amount,created,environment) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE owner=? AND created>?)",
      )
      .bind(
        ref,
        who,
        bundle.id,
        bundle.coins,
        amount,
        Date.now(),
        mode,
        who,
        Date.now() - 5000,
      )
      .run();
    if (!result.meta.changes)
      return { error: "Wait a few seconds before retrying." };
    const link = await provider(env, "", {
      amount,
      currency: "INR",
      accept_partial: false,
      reference_id: ref,
      description: "Chaos Party · " + bundle.coins + " cosmetic coins",
    });
    if (
      !/^plink_[a-zA-Z0-9]+$/.test(link.id) ||
      new URL(link.short_url).protocol !== "https:"
    )
      throw Error("Invalid payment link");
    await db
      .prepare("UPDATE orders SET provider_id=? WHERE ref=?")
      .bind(link.id, ref)
      .run();
    return { ref, url: link.short_url, mode };
  }
  if (action === "check") {
    const row = await db
      .prepare("SELECT * FROM orders WHERE owner=? AND environment=? AND ref=?")
      .bind(...args, String(msg.ref))
      .first();
    if (!row?.provider_id) return { error: "No matching order." };
    if (!row.paid) {
      const remote = await provider(env, "/" + row.provider_id);
      if (
        remote.id !== row.provider_id ||
        remote.reference_id !== row.ref ||
        remote.amount !== row.amount ||
        remote.currency !== "INR" ||
        remote.amount_paid !== row.amount ||
        remote.status !== "paid"
      )
        return { error: "Payment not verified yet. No coins credited." };
      await db
        .prepare("UPDATE orders SET paid=1 WHERE ref=? AND paid=0")
        .bind(row.ref)
        .run();
    }
    return wallet();
  }
  if (action === "redeem") {
    const item = hats[msg.item];
    if (!Number.isInteger(msg.item) || !item?.cost)
      return { error: "Invalid item." };
    const result = await db
      .prepare(
        "INSERT OR IGNORE INTO wardrobe(owner,item,cost,environment) SELECT ?,?,?,? WHERE (" +
          balanceSQL +
          ")>=?",
      )
      .bind(who, String(msg.item), item.cost, mode, ...args, ...args, item.cost)
      .run();
    if (!result.meta.changes)
      return { error: "Already unlocked or insufficient balance." };
    return wallet();
  }
  return { error: "Unknown shop action." };
}
