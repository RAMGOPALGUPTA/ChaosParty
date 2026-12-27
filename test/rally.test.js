import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, step, ranking, mapFor } from "../src/world.js";
import { center, gateX, widthAt } from "../src/rally.js";
import { surface, grain, sky } from "../src/surface.js";
import { dailyGhost, personalBest } from "../src/ghost.js";
import { dispatch } from "../backend/rooms.js";
import { openDB } from "../backend/sqlite.js";
import { validFrame } from "../src/network.js";
import { user, results } from "../src/profile.js";
function duel(id = 11) {
  const g = newMatch(id, 12, [{}, {}], 2, { chaos: false });
  const [a, b] = g.state.players;
  g.state.t = 4;
  b.x = 4;
  b.z = 10;
  return { g, s: g.state, a, b };
}
function setGate(g, p, i) {
  const gate = g.map.floors[i];
  Object.assign(p, {
    z: gate.z - 0.08,
    cp: i - 1,
    x: gateX(g.map, gate, g.state.t),
    vz: 15,
  });
  return gate;
}
test("seeded rally roads rebuild from the same seed and vary across seeds", () => {
  for (const id of [11, 12]) {
    assert.deepEqual(mapFor(id, 2), mapFor(id, 2));
    assert.notDeepEqual(
      mapFor(id, 2).floors.map((f) => f.kind),
      mapFor(id, 102).floors.map((f) => f.kind),
    );
    for (let i = 0; i < 7; i++) {
      const map = mapFor(id, i);
      for (const g of map.floors) {
        assert.ok(Math.abs(g.x - gateX(map, g, 12)) < g.half - 1.9);
        assert.ok(Math.abs(g.x - center(map, g.z + 0.1)) < 0.12);
      }
    }
  }
});
test("new racers have three seconds of launch protection, then can counter an incoming zap", () => {
  const { a, b, s, g } = duel();
  s.t = 0;
  step(g, [{ punch: true }]);
  assert.equal(a.charge, 1);
  s.t = 3.1;
  step(g, [{ punch: true }]);
  assert.equal(a.charge, 0);
  assert.ok(b.warning > 0.7);
  for (let i = 0; i < 48; i++) step(g, [{}, { jump: i === 25 }]);
  assert.equal(b.falls, 0);
  assert.equal(b.warning, 0);
  assert.ok(b.boost > 0);
});
test("undodged zap stuns a rival and breaks the chain while preserving banked points", () => {
  const { a, b, g } = duel(12);
  b.score = 20;
  b.stash = 8;
  b.chain = 3;
  step(g, [{ punch: true }]);
  for (let i = 0; i < 48; i++) step(g, []);
  assert.equal(a.hits, 1);
  assert.equal(b.chain, 0);
  assert.equal(b.stash, 4);
  assert.equal(b.score, 20);
});
test("fork permits shield lane or a rewarding jump, grounded shortcut causes a crash", () => {
  for (const path of ["safe", "jump", "miss"]) {
    const { a, g } = duel();
    const gate = setGate(g, a, 3);
    if (path === "safe") a.x = gate.x - gate.lane * 4;
    if (path === "jump") {
      a.y = 1.35;
      a.ground = false;
    }
    step(g, []);
    assert.equal(a.cp, 3);
    assert.equal(a.shield, path === "safe");
    assert.equal(a.rings, Number(path === "jump"));
    assert.equal(a.falls, Number(path === "miss"));
  }
});
test("midnight rings multiply, bank at checkpoint and double at the end", () => {
  const { a, s, g } = duel(12);
  setGate(g, a, 1);
  step(g, []);
  assert.equal(a.stash, 1);
  setGate(g, a, 3);
  step(g, []);
  assert.equal(a.stash, 3);
  setGate(g, a, 5);
  step(g, []);
  assert.equal(a.stash, 9);
  assert.ok(a.shield);
  setGate(g, a, 6);
  step(g, []);
  assert.equal(a.stash, 0);
  assert.equal(a.score, 9);
  s.t = s.limit - 0.01;
  setGate(g, a, 7);
  g.map.floors[7].kind = "ring";
  a.x = gateX(g.map, g.map.floors[7], s.t);
  step(g, []);
  assert.equal(a.score, 17);
  assert.ok(s.over);
  assert.equal(ranking(g.map, s)[0].id, a.id);
});
test("both rally modes last over a minute and bots use the track at every difficulty", () => {
  for (const id of [11, 12])
    for (let difficulty = 0; difficulty < 3; difficulty++) {
      const g = newMatch(id, 35, [], 8, { difficulty });
      for (let i = 0; !g.state.over && i < 13500; i++) step(g, []);
      assert.ok(g.state.over && g.state.t > 60);
      assert.ok(validFrame(g.state));
      for (const p of g.state.players) {
        assert.ok(p.rings > 5);
        assert.ok(Math.abs(p.x - center(g.map, p.z)) <= widthAt(g.map, p.z));
        if (id === 11) assert.ok(p.finish);
      }
    }
});
test("texture is tileable, roughness varies and the sky contains high dynamic range light", () => {
  assert.equal(grain(42, 0.25, 0, 8), grain(42, 0.25, 1, 8));
  const m = surface(false, false, true);
  assert.ok(new Set(m.roughnessMap.image.data).size > 60);
  assert.ok(m.map !== m.roughnessMap);
  assert.ok(sky(false).image.data.some((h) => h > 0x4000));
  assert.ok(sky(false) !== sky(true));
});
test("local ghost keeps only the fastest run for a matching daily seed without adding a racer", (t) => {
  const prev = globalThis.localStorage,
    store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k),
    setItem: (k, v) => store.set(k, v),
  };
  t.after(() => {
    globalThis.localStorage = prev;
  });
  const r = dailyGhost(2);
  for (let i = 0; i < 11; i++)
    r.tick({ t: i / 10, players: [{ x: 0, y: 0, z: i }] });
  assert.ok(r.finish(1));
  assert.equal(personalBest(3), null);
  const s = { players: [{ x: 0, y: 0, z: 0 }], t: 0.45 };
  const replay = dailyGhost(2);
  replay.tick(s);
  assert.equal(s.players.length, 1);
  assert.equal(s.ghost.z, 4.5);
  assert.ok(!replay.finish(2));
});
test("rally points cannot be spent as coins or counted as pickup stars", () => {
  const { g, a, s } = duel(12);
  a.score = 380;
  const stars = user.stars;
  assert.ok(results(g.map, s, a, 1).coins < 70);
  assert.equal(user.stars, stars);
});
test("hosted rally shares geometry and outcomes through an entire two-client race", async (t) => {
  const db = openDB(":memory:");
  t.after(() => db.close());
  let now = 90000;
  const a = await dispatch(
    db,
    {
      type: "create",
      mode: 11,
      settings: { bots: false, capacity: 2, time: 30 },
    },
    now,
  );
  const b = await dispatch(db, { type: "join", code: a.code }, now);
  const act = (p, type, input = {}) =>
    dispatch(db, { code: a.code, type, secret: p.secret, input }, now);
  let frame = await act(a, "start"),
    other;
  const course = mapFor(11, frame.seed, frame.settings);
  for (let i = 0; i < 180 && frame.type !== "end"; i++) {
    const p = frame.state.players[0],
      turn = (center(course, p.z + 5) - p.x) * 0.33;
    now += 200;
    frame = await act(a, "sync", {
      z: 1,
      x: Math.max(-1, Math.min(1, turn)),
      dash: i % 20 === 0,
      jump: i % 5 === 0,
    });
    other = await act(b, "sync", { z: 0.9, punch: i % 15 === 0 });
    assert.equal(frame.seed, other.seed);
    assert.deepEqual(JSON.parse(JSON.stringify(frame.state)), other.state);
  }
  assert.equal(frame.type, "end");
  assert.ok(frame.state.players.some((p) => p.finish));
});

test("a missed red hurdle rebounds before the bar and clears its top", () => {
  const { a, g } = duel();
  const n = g.map.floors.findIndex((g) => g.kind === "bar");
  const gate = setGate(g, a, n);
  a.z = gate.z - 1.08;
  step(g, []);
  assert.ok(a.z < gate.z && a.stun > 0 && a.vy > 8);
  for (let i = 0; i < 26 && a.z < gate.z; i++) step(g, []);
  assert.ok(a.z >= gate.z && a.y > 0.95);
  assert.equal(a.falls, 1);
});
