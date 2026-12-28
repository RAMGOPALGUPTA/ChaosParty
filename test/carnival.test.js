import test from "node:test";
import assert from "node:assert/strict";
import { openDB } from "../backend/sqlite.js";
import { api } from "../backend/api.js";
import { user, claimTier, profileData } from "../src/profile.js";
import { newMatch, step, roster } from "../src/world.js";
import { dispatch } from "../backend/rooms.js";
import { skins } from "../src/art.js";
const site = "https://game.example";
function route(db, id, body, origin = site, managedIdentity = true) {
  const headers = { "content-type": "application/json", origin };
  if (id) {
    headers["oai-authenticated-user-id"] = id;
    headers["oai-authenticated-user-email"] = "private@example.org";
  }
  return api(
    new Request(site + "/api/profile", {
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
      headers,
    }),
    { DB: db, managedIdentity },
  );
}
test("guest and standalone requests cannot write a cloud save or impersonate a player", async (t) => {
  const db = openDB(":memory:");
  t.after(() => db.close());
  assert.deepEqual(await (await route(db)).json(), { guest: true });
  assert.equal((await route(db, null, { profile: user })).status, 401);
  assert.equal(
    (await route(db, "alice", { profile: user }, site, false)).status,
    404,
  );
  const stamp = await (await route(db, "alice")).json();
  assert.equal(
    (
      await route(
        db,
        "alice",
        { ...stamp, profile: user },
        "https://other.example",
      )
    ).status,
    403,
  );
  assert.equal(
    (await route(db, "bob", { ...stamp, profile: user })).status,
    403,
  );
  assert.equal(
    (await route(db, "alice", { ...stamp, profile: {} })).status,
    400,
  );
});
test("cross-device saves preserve unlocks, avoid contact details, isolate players and reject stale writes", async (t) => {
  const db = openDB(":memory:");
  t.after(() => db.close());
  const snapshot = async (who) => (await route(db, who)).json();
  const initial = await snapshot("a");
  const data = {
    ...initial,
    profile: {
      ...user,
      skin: 12,
      xp: 155,
      mode: 13,
      owned: [0, 2],
      unlocked: [0, 1],
      name: "Tilly",
      best: { 13: 28.54 },
      pass: [0],
      email: "should not be saved",
      music: 0.33,
    },
  };
  const writes = await Promise.all([
    route(db, "a", data),
    route(db, "a", data),
  ]);
  assert.deepEqual(writes.map((w) => w.status).sort(), [200, 409]);
  const second = await snapshot("a");
  assert.equal(second.revision, 1);
  assert.equal(second.profile.best[13], 28.54);
  assert.equal(second.profile.skin, 12);
  assert.deepEqual(second.profile.owned, [0, 2]);
  assert.deepEqual(second.profile.pass, [0]);
  assert.equal(second.profile.music, undefined);
  assert.equal(second.profile.email, undefined);
  assert.equal((await snapshot("b")).profile, null);
  assert.equal(
    (
      await route(db, "a", {
        ...second,
        profile: { ...second.profile, xp: 835 },
      })
    ).status,
    200,
  );
  assert.equal((await route(db, "a", second)).status, 409);
  assert.equal((await snapshot("a")).profile.xp, 835);
});
test("profile fields are limited to supported game values and each pass reward is claimable once", () => {
  const safe = profileData({
    name: "<a!>",
    coins: -15,
    skin: 900,
    mode: 102,
    unlocked: [9, 2, 2],
    xp: NaN,
  });
  assert.equal(safe.name, "a");
  assert.equal(safe.coins, 0);
  assert.ok(safe.skin < roster.length && safe.mode < 14);
  assert.deepEqual(safe.unlocked, [0, 2]);
  assert.equal(claimTier(0), false);
  user.xp = 200;
  assert.equal(claimTier(0), true);
  assert.equal(claimTier(0), false);
  assert.equal(user.coins, 30);
  assert.equal(claimTier(2), true);
  assert.equal(user.extra, 2);
  assert.equal(claimTier(2), false);
});
test("spring pads launch once, clear dash cooldown and reward a diving landing", () => {
  for (const dive of [false, true]) {
    const g = newMatch(13, 28, [{}], 1, { chaos: false }),
      p = g.state.players[0],
      pad = g.map.pads[0];
    g.state.t = 1;
    Object.assign(p, {
      x: pad.x,
      z: pad.z,
      y: 0.01,
      vy: -2,
      cool: 2,
      dive: dive ? 0.25 : 0,
      ground: false,
    });
    step(g, [{}]);
    assert.equal(p.ground, false);
    assert.ok(p.vy >= 13 && p.cool === 0);
    assert.equal(p.shield, dive);
    assert.equal(g.state.vfx.at(-1).kind, dive ? "superbounce" : "bounce");
    Object.assign(p, { y: 0, vy: 0 });
    step(g, [{}]);
    assert.ok(p.ground);
  }
});
test("hosted Candy Carnival accepts the new characters for two players", async (t) => {
  assert.equal(skins.length, roster.length);
  const db = openDB(":memory:");
  t.after(() => db.close());
  const one = await dispatch(db, {
    type: "create",
    mode: 13,
    name: "One",
    skin: 6,
    settings: { bots: false },
  });
  const two = await dispatch(db, {
    type: "join",
    code: one.code,
    name: "Two",
    skin: 12,
  });
  assert.equal(two.people.length, 2);
  const start = await dispatch(db, {
    type: "start",
    code: one.code,
    secret: one.secret,
  });
  assert.equal(start.state.stage, 13);
  assert.deepEqual(
    start.state.players.map((p) => p.skin),
    [6, 12],
  );
});

test("account client imports guest progress, retries offline, keeps newer edits and resolves device conflicts", async (t) => {
  const { cloud, loadProfile, resolveSave, flush } = await import(
    "../src/cloud.js"
  );
  const { save, linkProfile, guestKey } = await import("../src/profile.js");
  const copy = structuredClone(user);
  const db = openDB(":memory:");
  const local = new Map([[guestKey, JSON.stringify(copy)]]);
  const before = new Map(
    ["window", "document", "localStorage", "fetch"].map((k) => [
      k,
      Object.getOwnPropertyDescriptor(globalThis, k),
    ]),
  );
  t.after(() => {
    linkProfile(undefined);
    Object.assign(user, copy);
    for (const [k, v] of before)
      if (v) Object.defineProperty(globalThis, k, v);
      else delete globalThis[k];
    db.close();
  });
  globalThis.window = globalThis.document = new EventTarget();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => local.get(k) ?? null,
      setItem: (k, v) => local.set(k, v),
      removeItem: (k) => local.delete(k),
    },
  });
  let offline = false;
  globalThis.fetch = async (url, { body } = {}) => {
    assert.equal(url, "/api/profile");
    if (offline) throw Error("offline");
    return route(db, "guest-to-player", body ? JSON.parse(body) : undefined);
  };
  const get = async () => (await route(db, "guest-to-player")).json();
  user.xp = 400;
  await loadProfile(() => {});
  await flush();
  const first = await get();
  assert.equal(cloud.state, "saved");
  assert.equal(first.profile.xp, 400);
  const pending = "chaos-pending-" + first.owner;
  offline = true;
  user.xp = 610;
  save();
  await flush();
  assert.equal(cloud.state, "offline");
  assert.equal(JSON.parse(local.get(pending)).data.xp, 610);
  offline = false;
  await flush();
  assert.equal((await get()).profile.xp, 610);
  assert.ok(!local.has(pending));
  const other = async (xp) => {
    const data = await get();
    data.profile.xp = xp;
    assert.equal((await route(db, "guest-to-player", data)).status, 200);
  };
  await other(733);
  user.xp = 751;
  save();
  await flush();
  assert.equal(cloud.state, "conflict");
  user.xp = 765;
  save();
  assert.equal(JSON.parse(local.get(pending)).data.xp, 765);
  resolveSave(false);
  await flush();
  assert.equal((await get()).profile.xp, 765);
  await other(820);
  user.xp = 780;
  save();
  await flush();
  assert.equal(cloud.state, "conflict");
  resolveSave(true);
  assert.equal(user.xp, 820);
  assert.equal(cloud.state, "saved");
  assert.ok(!local.has(pending));
  assert.deepEqual(JSON.parse(local.get(guestKey)), copy);
});
