import test from "node:test";
import assert from "node:assert/strict";
import { makeBridge, integrated, portal } from "../src/platform.js";
import { readInvite, inviteURL, verdict, runTarget } from "../src/invite.js";
import { mapFor } from "../src/world.js";
import { makeBudget } from "../backend/traffic.js";
import { api } from "../backend/api.js";
import { openDB } from "../backend/sqlite.js";
import { dispatch } from "../backend/rooms.js";
test("a room invite carries only a valid five-character code", () => {
  const where = inviteURL("https://party.example/?debug=true#old", {
    code: "J5H7Y",
    secret: "never",
  });
  assert.equal(where, "https://party.example/#room=J5H7Y");
  assert.deepEqual(readInvite(new URL(where).hash), { code: "J5H7Y" });
  for (const str of [
    "#room=X",
    "https://example.org",
    "#room=X4P33&secret=test",
    "#race=11.3.2.5",
    "#race=12.45.3.250",
    "#race=12.45.0.0",
    "#race=13.45.0.250",
  ])
    assert.equal(readInvite(str), null);
});
test("rally challenges keep the course and difficulty and compare centiseconds or points", () => {
  const course = mapFor(11, 20261227, { difficulty: 2 });
  const invite = runTarget(course, { finish: 120.3451 });
  const target = readInvite(
    new URL(inviteURL("https://game.example", invite)).hash,
  );
  assert.deepEqual(mapFor(target.mode, target.seed, target), course);
  assert.equal(verdict(target, { finish: 118.2 }), "Won by 2.15s");
  assert.equal(verdict(target, { finish: 120.3499 }), "Dead heat!");
  assert.equal(verdict(target, { finish: 0 }), "Time ran out");
  const rush = runTarget(mapFor(12, 6), { score: 58 });
  assert.equal(verdict(rush, { score: 52 }), "Missed by 6 pts");
  assert.equal(runTarget(mapFor(11, 3, { time: 30 }), { finish: 18 }), null);
});
test("web and basic builds have no enabled advertising integration by default", async () => {
  assert.equal(portal, false);
  assert.equal(integrated, false);
  const b = makeBridge({ mute() {} });
  await b.init(null);
  b.gameplay(true);
  b.finish();
  await b.betweenRounds();
  assert.ok(!b.busy);
});
test("portal break requires two completed games and three minutes of play, preserves platform mute", async () => {
  let t = 0,
    callback,
    listener,
    muted = false;
  const events = [];
  const b = makeBridge({ now: () => t, mute: (flag) => (muted = flag) });
  await b.init({
    async init() {},
    game: {
      settings: {},
      addSettingsChangeListener: (cb) => (listener = cb),
      gameplayStart: () => events.push("+"),
      gameplayStop: () => events.push("-"),
    },
    ad: {
      requestAd(kind, cb) {
        assert.equal(kind, "midgame");
        callback = cb;
      },
    },
  });
  b.gameplay(true);
  b.gameplay(true);
  t += 100000;
  b.finish();
  await b.betweenRounds();
  assert.equal(callback, undefined);
  t += 50000;
  b.gameplay(true);
  t += 55000;
  b.finish();
  await b.betweenRounds();
  assert.equal(callback, undefined);
  b.gameplay(true);
  t += 30000;
  await b.betweenRounds();
  assert.equal(callback, undefined);
  b.finish();
  const wait = b.betweenRounds();
  assert.ok(muted && b.busy);
  callback.adStarted();
  listener({ muteAudio: true });
  callback.adFinished();
  await wait;
  assert.ok(!b.busy && muted);
  listener({ muteAudio: false });
  assert.ok(!muted);
  assert.equal(events.join(""), "+-+-+-");
});
test("portal handles ad errors, timeouts and thrown requests without blocking the next round", async () => {
  for (const reason of ["error", "timeout", "throw"]) {
    let t = 0,
      flag,
      timer;
    const b = makeBridge({
      now: () => t,
      mute: (m) => (flag = m),
      schedule: (cb) => {
        timer = cb;
        return 1;
      },
      cancel() {},
    });
    await b.init({
      init() {},
      game: {},
      ad: {
        requestAd(kind, cb) {
          if (reason === "error") cb.adError();
          else if (reason === "throw") throw Error("no inventory");
          else timer();
        },
      },
    });
    for (let i = 0; i < 2; i++) {
      b.gameplay(true);
      t += 100000;
      b.finish();
    }
    await b.betweenRounds();
    assert.ok(!flag && !b.busy);
  }
});
test("a burst of joins does not block a match in progress and the limit refills", () => {
  const ok = makeBudget();
  for (let i = 0; i < 32; i++) assert.ok(ok("a", "create", 1000));
  assert.ok(!ok("a", "join", 1000));
  assert.ok(ok("a", "sync", 1000));
  assert.ok(ok("b", "join", 1000));
  assert.ok(ok("a", "quick", 2000));
});
test("room service bounds message bytes, rejects malformed actions and keeps matchmaking separate", async (t) => {
  const DB = openDB(":memory:");
  t.after(() => DB.close());
  const call = (body) =>
    api(
      new Request("https://party.example/api/party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
      { DB },
    );
  assert.equal((await call("bad")).status, 400);
  assert.equal((await call("[]")).status, 400);
  assert.equal(
    (await call(JSON.stringify({ name: "🎮".repeat(2600) }))).status,
    413,
  );
  const room = await dispatch(DB, { type: "quick", mode: 1 });
  assert.equal(
    (await dispatch(DB, { type: "join", code: room.code })).type,
    "error",
  );
  assert.equal(
    (
      await dispatch(DB, {
        type: "unknown",
        code: room.code,
        secret: room.secret,
      })
    ).type,
    "error",
  );
  assert.equal(
    (await dispatch(DB, { type: "join", code: [room.code] })).type,
    "error",
  );
});
