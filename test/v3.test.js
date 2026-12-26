import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, step, ranking, makeTour, under, DT } from "../src/world.js";
import {
  tickDirector,
  gateAt,
  transfer,
  islandSafe,
  floorZ,
} from "../src/arenas.js";
import { strike, attack } from "../src/combat.js";
import { recordGame, dailySeed, user } from "../src/profile.js";

function duel(id = 5, seed = 42) {
  const g = newMatch(id, seed, [{}, {}], 2, { chaos: false });
  g.state.t = 1;
  for (const p of g.state.players) {
    p.x = 0;
    p.z = p.id * 1.45;
  }
  return g;
}
const advance = (g, n) => {
  for (let i = 0; i < n; i++) step(g, []);
};
test("grab, turn, throw and tumble with a credited ring-out", () => {
  const g = duel(),
    [a, b] = g.state.players;
  a.x = b.x = 6;
  step(g, [{ grab: true }]);
  assert.equal(b.heldBy, 0);
  assert.equal(a.carry, 1);
  assert.ok(b.y > 1.5);
  advance(g, 10);
  step(g, [{ x: 1, grab: true }]);
  assert.equal(a.throws, 1);
  assert.equal(b.heldBy, -1);
  assert.ok(b.vx >= 23 && b.stun > 0);
  advance(g, 7);
  assert.ok(Math.abs(b.rollZ) > 0.8);
  advance(g, 70);
  assert.equal(a.kos, 1);
  assert.equal(b.lives, 2);
  assert.equal(b.heat, 0);
});
test("two jump presses break a grab and protect the escapee", () => {
  const g = duel(),
    [a, b] = g.state.players;
  step(g, [{ grab: true }]);
  advance(g, 3);
  step(g, [{}, { jump: true }]);
  advance(g, 6);
  step(g, [{}, { jump: true }]);
  assert.equal(b.heldBy, -1);
  assert.equal(a.carry, -1);
  assert.ok(b.safe > 0 && b.vy > 0);
  assert.equal(a.throws, 0);
});
test("a dive is available once per jump and resets on landing", () => {
  const g = duel(8),
    p = g.state.players[0];
  step(g, [{ x: 1, jump: true }]);
  advance(g, 8);
  step(g, [{ dive: true }]);
  assert.ok(p.hasDived && p.vx > 12);
  advance(g, 8);
  const before = p.dive;
  step(g, [{ dive: true }]);
  assert.ok(p.dive < before);
  advance(g, 70);
  assert.ok(p.ground && !p.hasDived);
});
test("a timely dash recovers from a launch, spends cooldown and stops the spin", () => {
  const g = duel(),
    p = g.state.players[0];
  strike(p, 1, 0, 24);
  step(g, [{ dash: true, x: -1 }]);
  for (let i = 0; i < 8; i++) step(g, [{ x: -1 }]);
  assert.ok(p.cool > 2 && p.vx < 0 && p.vy > 0);
  assert.equal(p.stun, 0);
  assert.ok(g.state.vfx.some((e) => e.kind === "save"));
});
test("successive hits build launch power, then cool down", () => {
  const g = duel(),
    [a, b] = g.state.players;
  attack(g.state, a, b, 1, 0, 19);
  const speed = b.vx;
  b.safe = 0;
  attack(g.state, a, b, 1, 0, 19);
  assert.ok(b.vx > speed);
  assert.equal(b.heat, 72);
  b.vx = 0;
  advance(g, 303);
  assert.ok(b.heat > 0 && b.heat < 72);
});
test("the fuse transfers without resetting its timer, locks tag-backs and costs a life", () => {
  const g = duel(8),
    s = g.state,
    [a, b] = s.players;
  step(g, []);
  const end = s.fuse.end;
  s.t += 0.65;
  step(g, []);
  assert.equal(s.fuse.owner, 1);
  transfer(s, b, a);
  assert.equal(s.fuse.owner, 1);
  assert.equal(s.fuse.end, end);
  a.x = 11.32;
  step(g, [{ dash: true, x: 1 }]);
  assert.ok(a.x <= 11.34 && a.vx < 0);
  s.t = end;
  step(g, []);
  assert.equal(a.kos, 1);
  assert.equal(b.lives, 2);
  assert.equal(s.fuse.owner, 0);
});
test("a truck carries the pilot, the gate hits grounded players and clears an aerial player", () => {
  const g = duel(9),
    s = g.state,
    [a, b] = s.players;
  s.t = 2.25;
  const f = g.map.floors[gateAt(s).lane];
  a.x = b.x = f.x;
  a.z = b.z = gateAt(s).z;
  b.ground = false;
  b.y = 1.55;
  const prev = floorZ(f, s.t);
  step(g, []);
  assert.ok(a.stun && !b.stun);
  assert.notEqual(prev, floorZ(f, s.t));
  const another = duel(9),
    p = another.state.players[0],
    floor = another.map.floors[0];
  const offset = p.z - floorZ(floor, another.state.t);
  advance(another, 10);
  assert.ok(Math.abs(p.z - floorZ(floor, another.state.t) - offset) < 1e-6);
});
test("unsafe lava islands disappear, safe islands remain and respawns have support", () => {
  const g = duel(10),
    s = g.state,
    [a, b] = s.players;
  const unsafe = g.map.floors.findIndex((_, i) => !islandSafe(s.seed, i, 0));
  const safe = g.map.floors.findIndex((_, i) => islandSafe(s.seed, i, 0));
  const at = (p, i) => {
    p.x = g.map.floors[i].x;
    p.z = g.map.floors[i].z;
  };
  at(a, unsafe);
  at(b, safe);
  s.t = 5 - DT / 2;
  step(g, []);
  assert.equal(under(g.map, s, a.x, a.z), -1);
  assert.equal(under(g.map, s, b.x, b.z), safe);
  advance(g, 31);
  assert.equal(a.lives, 2);
  assert.ok(under(g.map, s, a.x, a.z) >= 0);
  assert.equal(b.lives, 3);
});
test("director reacts to crowded fights, repeated losses and open arenas with warnings", () => {
  for (const [stage, choice] of [
    [5, 4],
    [8, 0],
    [3, 5],
  ]) {
    const { map, state: s } = newMatch(stage, 2, [], 5);
    if (choice === 4) for (const p of s.players) p.x = p.z = 0;
    if (choice === 0) s.players[0].falls = 5;
    s.t = 5;
    tickDirector(map, s, strike);
    assert.equal(s.director.choice, choice);
    assert.equal(s.chaos, -1);
    s.t = 7;
    tickDirector(map, s, strike);
    assert.equal(s.chaos, choice);
    if (choice === 5) {
      assert.equal(s.hazards.length, 5);
      assert.ok(s.hazards[0].due > s.t);
      s.t += 1.52;
      tickDirector(map, s, strike);
      assert.equal(s.hazards.length, 4);
      assert.ok(s.players.some((p) => p.stun));
    }
  }
});
test("tour routes avoid repeats for every opener, cuts persist and final scores freeze", () => {
  for (let i = 0; i < 11; i++)
    for (const length of [3, 5]) {
      const route = makeTour(i, 12, 8, length).route;
      assert.equal(new Set(route).size, length);
      assert.ok(route.every((n) => Number.isInteger(n) && n >= 0 && n < 11));
    }
  const g = newMatch(
    0,
    12,
    Array.from({ length: 8 }, () => ({})),
    8,
    { series: 3 },
  );
  const s = g.state;
  for (let i = 0; i < 3; i++) {
    assert.equal(s.players.filter((p) => !p.cut).length, [8, 6, 4][i]);
    assert.equal(g.map.id, s.tour.route[i]);
    s.t = s.limit;
    step(g, []);
    if (i !== 2) {
      assert.ok(!s.over && s.tour.pause > 0);
      advance(g, 302);
    }
  }
  assert.ok(s.over && s.tour.finished);
  const list = ranking(g.map, s);
  assert.deepEqual(
    list.map((p) => !!p.cut),
    [false, false, false, false, true, true, true, true],
  );
  const copy = structuredClone(s);
  advance(g, 20);
  assert.deepEqual(copy, s);
});
test("daily Grand Tour gives double final points and only one daily bonus", () => {
  const seed = dailySeed();
  const g = newMatch(9, seed, [{}, {}], 2, { series: 5 });
  const s = g.state;
  assert.deepEqual(s.tour.route, makeTour(9, seed, 2, 5).route);
  for (let i = 0; i < 5; i++) {
    s.t = s.limit;
    if (g.map.race) s.players[0].finish = 19;
    step(g, []);
    if (!s.over) advance(g, 302);
  }
  assert.equal(s.tour.history.length, 5);
  assert.equal(s.tour.history[4].gain[0], 24);
  assert.equal(s.tour.points[0], 72);
  const first = recordGame(g.map, s, 0, 1, true);
  const next = recordGame(g.map, s, 0, 1, true);
  assert.ok(first.badges.includes("Daily finish +90"));
  assert.ok(!next.badges.includes("Daily finish +90"));
  assert.equal(user.dailyBest, 72);
  assert.equal(user.games, 10);
});
test("remote tournament scores and identities must be valid before display", async () => {
  const { validFrame } = await import("../src/network.js");
  const g = newMatch(9, 12, [{}, {}], 2, { series: 5 });
  assert.ok(validFrame(g.state));
  g.state.t = g.state.limit;
  step(g, []);
  assert.ok(validFrame(g.state));
  g.state.tour.history[0].gain[1] = "invalid";
  assert.ok(!validFrame(g.state));
  g.state.tour.history[0].gain[1] = 9;
  g.state.players[1].id = 8;
  assert.ok(!validFrame(g.state));
});
