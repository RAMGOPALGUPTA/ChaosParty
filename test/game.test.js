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
  events,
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
test("chaos director rotates through all four modifiers", () => {
  const g = local(),
    seen = new Set();
  for (let i = 0; i < 3500; i++) {
    step(g, []);
    if (g.state.chaos >= 0) seen.add(g.state.chaos);
  }
  assert.equal(seen.size, events.length);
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
  tick(g, 70);
  assert.ok(p.stun > 0);
});
