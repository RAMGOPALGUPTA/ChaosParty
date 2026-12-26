import { collide } from "../src/world.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  newMatch,
  step,
  ranking,
  modes,
  under,
  DT,
  mapFor,
} from "../src/world.js";
import { clean } from "../src/profile.js";
const local = (id = 0, seed = 593) =>
  newMatch(id, seed, [{ name: "Guest", skin: 0 }]);
const tick = (game, n, input = {}) => {
  while (n-- > 0) step(game, [input]);
};
test("same seed reconstructs a course, alternate seeds vary lanes", () => {
  assert.deepEqual(mapFor(0, 12), mapFor(0, 12));
  assert.notDeepEqual(mapFor(0, 12), mapFor(0, 13));
});
test("start lock, jump, landing and dash cooldown", () => {
  const g = local(),
    p = g.state.players[0];
  tick(g, 170, { z: 1 });
  assert.equal(p.z, 0);
  tick(g, 16);
  tick(g, 1, { jump: true });
  assert.ok(p.vy > 0);
  tick(g, 8);
  const velocity = p.vy;
  tick(g, 1, { jump: true });
  assert.ok(p.vy < velocity);
  tick(g, 58);
  assert.equal(p.y, 0);
  assert.ok(p.ground);
  tick(g, 1, { dash: true });
  assert.ok(p.cool > 2);
  tick(g, 12, { dash: true });
  assert.equal(p.burst, 0);
});
test("fall returns racer to last checkpoint", () => {
  const g = local(),
    p = g.state.players[0],
    f = g.map.floors[2];
  g.state.t = 1;
  p.x = f.x;
  p.z = f.z;
  tick(g, 1);
  assert.equal(p.cp, 2);
  p.x = 100;
  tick(g, 45);
  assert.equal(p.falls, 1);
  assert.equal(p.x, f.x);
  assert.equal(p.cp, 2);
});
test("collision and dash push, cooldown prevents repeated knockback", () => {
  const g = local(),
    [a, b] = g.state.players;
  g.state.t = 1;
  b.bot = false;
  b.x = 0;
  b.z = 0.93;
  tick(g, 1, { dash: true });
  assert.ok(b.stun > 0 && b.vz > 10 && b.safe > 0);
});
test("a stepped tile collapses and a stationary pilot is eliminated", () => {
  const g = local(2),
    p = g.state.players[0],
    idx = under(g.map, g.state, p.x, p.z);
  tick(g, 320);
  assert.ok(g.state.tiles[idx] < g.state.t);
  assert.ok(p.out);
  assert.ok(g.state.over);
});
test("single pickup counts once and reappears elsewhere", () => {
  const g = local(3),
    p = g.state.players[0];
  g.state.t = 1;
  g.state.stars = [{ x: p.x, z: p.z, ready: 0 }];
  tick(g, 2);
  assert.equal(p.score, 1);
  assert.ok(g.state.stars[0].ready > 1);
});
test("chaos director rotates through all four race modifiers", () => {
  const g = local(),
    seen = new Set();
  for (let i = 0; i < 3500; i++) {
    step(g, []);
    if (g.state.chaos >= 0) seen.add(g.state.chaos);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);
});
test("map simulations terminate and bots complete randomized courses", () => {
  for (let id = 0; id < modes.length; id++)
    for (let seed = 0; seed < 5; seed++) {
      const g = local(id, seed);
      tick(g, Math.ceil((modes[id].time + 4) / DT));
      assert.ok(g.state.over);
      const order = ranking(g.map, g.state);
      assert.equal(order.length, 8);
      if (id < 2) assert.ok(order.filter((p) => p.finish > 0).length >= 3);
      for (const p of order) assert.ok(Number.isFinite(p.x + p.y + p.z));
    }
});
test("human can finish a race and the server freezes the final standings", () => {
  const g = local();
  g.state.t = 1;
  const p = g.state.players[0];
  p.z = g.map.goal;
  tick(g, 1);
  assert.ok(g.state.over);
  assert.equal(ranking(g.map, g.state)[0], p);
  const final = structuredClone(g.state);
  tick(g, 100);
  assert.deepEqual(g.state, final);
});
test("display names remove markup and cap length", () => {
  assert.equal(clean("<b>Blaze</b>"), "bBlazeb");
  assert.equal(clean("😎"), "Player");
  assert.equal(clean("0123456789012345").length, 14);
});
test("survival resolves remaining bots after the human falls", () => {
  const g = local(2);
  tick(g, 400);
  assert.ok(g.state.over);
  assert.ok(g.state.players.filter((p) => !p.out).length <= 1);
  assert.ok(g.state.players.some((p) => p.out > g.state.players[0].out));
});
test("race star absorbs one collision and then expires", () => {
  const g = local(),
    p = g.state.players[0];
  g.state.t = 1;
  g.state.stars = [{ x: 0, z: 0, ready: 0 }];
  tick(g, 1);
  assert.equal(p.shield, true);
  g.map.balls = [{ x: 0, z: 0, travel: 0, speed: 0 }];
  tick(g, 1);
  assert.equal(p.stun, 0);
  assert.equal(p.shield, false);
  assert.ok(Math.hypot(p.x, p.z) >= 1.48);
  tick(g, 70);
  assert.equal(p.safe, 0);
  p.x = 0;
  p.z = -1.45;
  tick(g, 1);
  assert.ok(p.stun > 0);
});

test("swept spike contact blocks dashes during recovery but permits a high jump", () => {
  const g = local(1),
    p = g.state.players[0];
  g.map.spikes = [{ x: 0, z: 0, w: 5, phase: Math.PI / 2, speed: 0 }];
  g.map.balls = [];
  g.map.poles = [];
  for (const safe of [0, 1]) {
    Object.assign(p, { x: 0, y: 0, z: 2.2, vz: 22, safe, stun: 0 });
    collide(g.map, p, 1, 0, -2.2, 0);
    assert.ok(p.z <= -0.85);
    assert.equal(!!p.stun, !safe);
  }
  p.y = 1.5;
  p.z = 2;
  collide(g.map, p, 1, 0, -2, 1.5);
  assert.ok(p.z > 1.99);
});
test("bar, central post and rolling bumper stay solid above the former 1.1 cut-off", () => {
  const g = local(),
    p = g.state.players[0];
  g.map.poles = [{ x: 0, z: 0, s: 0, r: 5 }];
  g.map.balls = [];
  Object.assign(p, { x: 2, z: 0.4, y: 0, safe: 1 });
  collide(g.map, p, 0);
  assert.ok(p.z >= 0.82);
  Object.assign(p, { x: 0.25, z: 0, y: 1.24 });
  collide(g.map, p, 0);
  assert.ok(p.x >= 1.1);
  g.map.poles = [];
  g.map.balls = [{ x: 0, z: 0, speed: 0, travel: 0 }];
  p.x = 0.2;
  collide(g.map, p, 0);
  assert.ok(p.x >= 1.28);
});
test("punch credits a ring-out, consumes a life and respects disabled chaos", () => {
  const g = newMatch(5, 8, [{}, {}], 2, { lives: 2, chaos: false });
  let [a, b] = g.state.players;
  g.state.t = 7.1;
  Object.assign(a, { x: 7, z: 0 });
  Object.assign(b, { x: 9.5, z: 0 });
  tick(g, 1, { punch: true });
  tick(g, 55);
  assert.equal(b.lives, 1);
  assert.equal(a.kos, 1);
  assert.equal(g.state.chaos, -1);
  assert.ok(a.punch > 0);
  assert.equal(g.state.over, false);
});
test("crown control awards only grounded time in the active zone", () => {
  const g = newMatch(6, 10, [{}, {}], 2);
  g.state.t = 1;
  Object.assign(g.state.players[0], { x: 0, z: 0 });
  tick(g, 63);
  assert.equal(g.state.players[0].score, 1);
  assert.equal(g.state.players[1].score, 0);
});
test("long custom rounds retain a playable shrinking arena", () => {
  const game = newMatch(4, 641, [{ name: "A" }, { name: "B" }], 2, {
    time: 120,
    difficulty: 2,
  });
  game.state.t = 118;
  tick(game, 1);
  assert.ok(game.state.radius > 4 && game.state.radius < 5);
});
test("different difficulty changes course geometry, hazards and tile lifetimes", () => {
  const easy = mapFor(0, 77, { difficulty: 0 }),
    hard = mapFor(0, 77, { difficulty: 2 });
  assert.ok(hard.floors[1].w < easy.floors[1].w);
  assert.ok(Math.abs(hard.poles[0].s) > Math.abs(easy.poles[0].s));
  const tileTime = (difficulty) => {
    const g = newMatch(2, 50, [{}, {}], 2, { difficulty });
    g.state.t = 3;
    tick(g, 1);
    return Object.values(g.state.tiles)[0];
  };
  assert.ok(tileTime(2) < tileTime(0));
});
