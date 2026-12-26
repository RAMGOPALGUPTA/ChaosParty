import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../backend/rooms.js";
import { openDB } from "../backend/sqlite.js";
import { shop, environment } from "../backend/shop.js";
import { api } from "../backend/api.js";
const database = (t) => {
  const db = openDB(":memory:");
  t.after(() => db.close());
  return db;
};
test("two HTTP pilots play a custom round, receive identical results and rematch", async (t) => {
  const db = database(t);
  let now = 10000;
  const call = (msg) => dispatch(db, msg, now);
  const settings = {
    capacity: 2,
    lives: 2,
    bots: false,
    chaos: false,
    difficulty: 2,
    time: 30,
  };
  const host = await call({
      type: "create",
      mode: 5,
      settings,
      name: "Host",
      hat: 3,
    }),
    code = host.code;
  const cmd = (p, type, input) => call({ type, code, input, secret: p.secret });
  assert.equal((await cmd(host, "start")).type, "notice");
  const guest = await call({ type: "join", code, name: "Guest" });
  assert.equal(guest.you, 1);
  assert.deepEqual(guest.settings, settings);
  assert.equal((await call({ type: "join", code })).type, "error");
  assert.equal((await cmd(guest, "start")).type, "error");
  assert.equal(
    (await cmd({ secret: crypto.randomUUID() }, "sync")).type,
    "error",
  );
  let frame = await cmd(host, "start");
  assert.equal(frame.state.players.length, 2);
  assert.equal(frame.state.players[0].lives, 2);
  assert.equal(frame.state.players[0].hat, 3);
  for (let j = 0; j < 110 && frame.type !== "end"; j++) {
    now += 400;
    frame = await cmd(host, "sync");
    if (frame.type === "end") break;
    const second = await cmd(guest, "sync");
    assert.equal(second.state.t, frame.state.t);
    assert.equal(second.state.chaos, -1);
  }
  assert.equal(frame.type, "end");
  const back = await cmd(host, "return");
  assert.equal(back.type, "lobby");
  assert.equal(back.people[1].waiting, true);
  assert.equal((await cmd(host, "start")).type, "notice");
  const late = await cmd(guest, "sync");
  assert.equal(late.type, "end");
  assert.deepEqual(late.state, frame.state);
  assert.equal((await cmd(guest, "return")).type, "lobby");
  assert.equal((await cmd(host, "start")).type, "frame");
});
test("quick queue pairs by mode and fills empty slots with bots", async (t) => {
  const db = database(t);
  const h = await dispatch(db, { type: "quick", mode: 7 }, 1000);
  const g = await dispatch(db, { type: "quick", mode: 7 }, 1200);
  assert.equal(h.code, g.code);
  const m = await dispatch(
    db,
    { type: "sync", secret: g.secret, code: g.code },
    9100,
  );
  assert.equal(m.type, "frame");
  assert.equal(m.state.players.filter((p) => p.bot).length, 6);
});
test("shop is off by default, cookies are private and cross-site POST is refused", async (t) => {
  const env = { DB: database(t) };
  const req = (site) =>
    new Request("https://example.org/api/shop/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Sec-Fetch-Site": site },
      body: "{}",
    });
  const res = await api(req("same-origin"), env);
  assert.match(res.headers.get("set-cookie"), /HttpOnly.*Secure/);
  assert.equal((await res.json()).mode, "offline");
  assert.equal((await api(req("cross-site"), env)).status, 403);
  assert.ok((await shop(env, "guest", "order", { sku: "s" })).error);
  assert.equal(
    environment({
      RAZORPAY_KEY_ID: "rzp_live_example",
      RAZORPAY_KEY_SECRET: "dummy",
    }),
    "offline",
  );
});
test("simulated provider, verified amounts only, isolated wallets and single payout", async (t) => {
  const env = {
    DB: database(t),
    RAZORPAY_KEY_ID: "rzp_test_example",
    RAZORPAY_KEY_SECRET: "dummy",
  };
  let remote;
  const fake = async (e, path, body) => {
    if (body) {
      assert.equal(body.amount, 2900);
      remote = {
        ...body,
        id: "plink_abc",
        short_url: "https://example.org/mock",
        status: "created",
        amount_paid: 0,
      };
    } else assert.equal(path, "/plink_abc");
    return remote;
  };
  const call = (a, b, user = "test") => shop(env, user, a, b, fake);
  const { ref } = await call("order", { sku: "s", amount: 1 });
  assert.ok((await call("check", { ref })).error);
  remote.status = "paid";
  remote.amount_paid = 1;
  assert.ok((await call("check", { ref })).error);
  remote.amount_paid = 2900;
  assert.ok((await call("check", { ref }, "other")).error);
  const responses = await Promise.all([
    call("check", { ref }),
    call("check", { ref }),
  ]);
  for (const r of responses) assert.equal(r.balance, 120);
  assert.equal((await call("redeem", { item: 1 })).balance, 20);
  assert.ok((await call("redeem", { item: 1 })).error);
  const final = await call("check", { ref });
  assert.equal(final.balance, 20);
  assert.deepEqual(final.items, [1]);
});
