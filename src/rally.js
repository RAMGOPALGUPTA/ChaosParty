import { burst, tickDirector } from "./arenas.js";
import { tumble } from "./combat.js";

// Sampling by integer lattice coordinate keeps generated roads reproducible
// across reconnects and allows the renderer to stream just the visible stretch.
export function hash(seed, n) {
  let x = Math.imul(seed ^ Math.imul(n, 0x9e3779b1), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export function noise(seed, n) {
  const i = Math.floor(n),
    f = n - i;
  return mix(hash(seed, i), hash(seed, i + 1), f * f * (3 - 2 * f));
}
export const section = 30;
export function rallyMap(id, seed, settings) {
  const night = id === 12;
  const goal = night
    ? 6000
    : settings.time
      ? Math.max(9, Math.floor(settings.time * 0.34)) * section
      : 2160;
  const map = {
    id,
    seed,
    settings,
    race: !night,
    rally: true,
    night,
    goal,
    floors: [],
    spikes: [],
    pads: [],
    poles: [],
    balls: [],
    pickups: [],
  };
  // One steering or timing decision per sector. No jump coincides with a steering gate.
  for (let i = 0; i <= goal / section; i++) {
    const alt = hash(seed + 81, i),
      period = i % 6;
    let kind =
      i === goal / section
        ? "finish"
        : i === 0
          ? "start"
          : period === 0
            ? "bank"
            : night
              ? ["", "ring", "swing", "ring", "bar", "double"][period]
              : [
                  "",
                  "ring",
                  alt > 0.5 ? "bar" : "swing",
                  "fork",
                  "ring",
                  alt > 0.52 ? "swing" : "bar",
                ][period];
    if (i > 6 && period !== 0 && kind !== "finish") {
      const set = night
        ? [
            ["ring", "double", "bar", "swing", "double"],
            ["double", "ring", "bar", "double", "swing"],
            ["swing", "ring", "double", "bar", "ring"],
          ]
        : [
            ["fork", "ring", "swing", "bar", "ring"],
            ["bar", "fork", "ring", "swing", "fork"],
            ["ring", "swing", "fork", "bar", "ring"],
          ];
      kind =
        set[Math.floor(hash(seed + 93, Math.floor(i / 6)) * set.length)][
          period - 1
        ];
    }
    const z = section * i,
      lane = hash(seed + 31, i) < 0.5 ? -1 : 1;
    const half = widthAt(map, z);
    const gate = {
      kind,
      z,
      x: center(map, z),
      half,
      lane,
      phase: alt * Math.PI * 2,
    };
    map.floors.push(gate);
  }
  return map;
}
export function center(m, z) {
  const seed = m.seed;
  const bend =
    (noise(seed, z / 83) - 0.5) * 34 + (noise(seed + 58, z / 35) - 0.5) * 8;
  return bend * clamp(z / 65, 0, 1);
}
export function widthAt(m, z) {
  return (
    (m.night ? 8 : 9) +
    (1 - m.settings.difficulty) * 0.65 +
    1.75 * noise(m.seed + 101, z / 60)
  );
}
export function gateX(m, g, t) {
  if (g.kind === "swing")
    return (
      g.x +
      Math.sin(g.phase + t * (1.6 + m.settings.difficulty * 0.23)) *
        (g.half - 2.5)
    );
  if (g.kind === "double") return g.x + g.lane * 4.5;
  if (g.kind === "ring" || g.kind === "fork")
    return g.x + g.lane * (m.night ? 4.8 : 4.4);
  return g.x;
}
export function rallyPilot() {
  return {
    warning: 0,
    lockedBy: -1,
    rings: 0,
    chain: 0,
    maxChain: 0,
    stash: 0,
    charge: 1,
    draft: 0,
    flashed: 0,
    lap: 0,
    banked: 0,
  };
}
function bot(p, map, s) {
  const gate = map.floors[p.cp + 1];
  if (!gate) return { z: 1 };
  const dx = gate.z - p.z,
    predict = dx / Math.max(10, p.vz);
  const d = map.settings.difficulty,
    skill = p.skill;
  const smart = hash(s.seed + 331 * p.id, p.cp) > [0.44, 0.22, 0.07][d];
  let aim = center(map, p.z + Math.min(dx, 9));
  if (dx < 21 && smart) {
    if (["ring", "fork", "double"].includes(gate.kind))
      aim = gateX(map, gate, s.t);
    if (gate.kind === "swing")
      aim =
        gate.x + 4.4 * Math.sign(gate.x - gateX(map, gate, s.t + predict) || 1);
  }
  const wiggle = Math.sin(p.id * 3 + s.t * 2.4) * (1 - skill) * 4;
  const jump =
    smart &&
    dx > 1.6 &&
    dx < p.vz * 0.33 &&
    ["bar", "fork", "swing"].includes(gate.kind);
  const rival = s.players.some(
    (q) =>
      q !== p &&
      !q.finish &&
      q.z > p.z &&
      q.z - p.z < 14 &&
      Math.abs(q.x - p.x) < 5,
  );
  return {
    x: clamp((aim + wiggle - p.x - p.vx * 0.12) * 0.42, -1, 1),
    z: clamp((skill - 0.49) * 1.83, 0.15, 1),
    jump,
    dash: smart && dx > 16 && Math.sin(s.t * 1.3 + p.id) > 0.32,
    punch: smart && rival && p.charge > 0 && Math.sin(p.id + s.t * 1.3) > 0.42,
  };
}
function crash(s, p, force) {
  if (p.safe > 0 || p.out || p.finish) return;
  if (p.shield) {
    p.shield = false;
    p.safe = 0.85;
    burst(s, "save", p.x, p.z, p.id);
    return;
  }
  p.safe = 1.35;
  p.stun = 0.38;
  p.impact++;
  p.spinX = 14;
  p.spinZ = (p.id % 2 ? 1 : -1) * 6;
  p.vz = 2;
  p.vx = force;
  p.vy = 4.4;
  p.ground = false;
  p.boost = p.burst = p.dive = 0;
  p.stash = Math.floor(p.stash * 0.5);
  p.chain = 0;
  p.falls++;
  burst(s, "smack", p.x, p.z, -1, p.id);
}
function ring(s, p, value = 1) {
  p.chain++;
  p.maxChain = Math.max(p.chain, p.maxChain);
  p.rings++;
  p.stash +=
    value *
    Math.min(5, p.chain) *
    (s.stage === 12 && s.limit - s.t <= 25 ? 2 : 1);
  p.boost = value === 2 ? 2.1 : 1.04;
  if (p.chain % 3 === 0) p.shield = true;
  if (p.rings % 2 === 0) p.charge = Math.min(2, p.charge + 1);
  burst(s, "ring", p.x, p.z, p.id, -1, p.y + 1);
}
function crossGate(map, s, p, g) {
  const x = p.x - gateX(map, g, s.t),
    nx = p.x - g.x;
  p.cp++;
  switch (g.kind) {
    case "ring":
    case "double":
      if (Math.abs(x) < 2.35) ring(s, p, g.kind === "double" ? 2 : 1);
      else if (g.kind === "double" && Math.abs(nx + g.lane * 4.5) < 2.35)
        ring(s, p);
      else p.chain = 0;
      break;
    case "fork":
      if (Math.abs(nx) < 1.25) {
        const sign = Math.sign(nx || 1);
        crash(s, p, sign * 7);
        p.x = g.x + sign * 1.45;
      } else if (nx * g.lane > 0) {
        if (p.y < 0.97) crash(s, p, -g.lane * 6);
        else ring(s, p, 2);
      } else p.shield = true;
      break;
    case "swing":
      if (Math.abs(x) < 1.97 && p.y < 1.48) crash(s, p, Math.sign(x || 1) * 8);
      else if (Math.abs(x) < 2.8 && p.y < 1.5) ring(s, p);
      break;
    case "bar":
      if (p.y < 0.95) crash(s, p, Math.sign(nx) * -4);
      else {
        p.cool = 0;
        burst(s, "clear", p.x, p.z, p.id);
      }
      break;
    case "bank":
      p.lap++;
      p.banked = p.stash;
      p.score += p.stash;
      p.stash = 0;
      p.charge = Math.max(1, p.charge);
      p.cool = 0;
      burst(s, "check", p.x, p.z, p.id);
      break;
    case "finish":
      p.finish = s.t;
      p.score += p.stash;
      p.stash = 0;
      burst(s, "check", p.x, p.z, p.id);
      break;
  }
}
export function rallyTick(map, s, inputs, dt) {
  tickDirector(map, s, (p, x) => crash(s, p, Math.sign(x) * 7));
  const active = s.players.filter((p) => !p.out && !p.finish);
  // Resolve drafting off the same snapshot for all entrants.
  for (const p of active) {
    const behind = active.some(
      (q) =>
        q !== p &&
        q.z - p.z > 1 &&
        q.z - p.z < 10 &&
        Math.abs(q.x - p.x) < 2.35,
    );
    p.draft = clamp(p.draft + (behind ? 2 : -1.25) * dt, 0, 1);
  }
  for (const p of active) {
    const a = p.bot ? bot(p, map, s) : inputs[p.id] || {};
    for (const k of [
      "cool",
      "boost",
      "burst",
      "safe",
      "dive",
      "stun",
      "pulse",
      "punch",
      "flashed",
      "buffer",
    ])
      p[k] = Math.max(0, p[k] - dt);
    tumble(p, dt);
    if (a.jump) p.buffer = 0.15;
    if (!p.stun) {
      if (p.ground && p.buffer) {
        p.vy = s.chaos === 3 ? 13 : 10.9;
        p.buffer = 0;
        p.ground = false;
        p.grace = 0;
      }
      if (a.dive && !p.ground && !p.hasDived) {
        p.hasDived = true;
        p.dive = 0.36;
        p.vy = Math.max(p.vy * 0.3, 2.7);
        p.burst = 0.34;
        burst(s, "dive", p.x, p.z, p.id);
      }
      if (a.dash && !p.cool) {
        p.burst = 0.56;
        p.cool = s.chaos === 2 ? 1.15 : 3.5;
        burst(s, "boost", p.x, p.z, p.id);
      }
      if (s.t >= 3 && a.punch && p.charge && !p.punch) {
        const target = active
          .filter(
            (q) =>
              q !== p &&
              !q.finish &&
              !q.safe &&
              !q.warning &&
              q.z > p.z &&
              q.z - p.z < 23 &&
              Math.abs(q.x - p.x) < 7,
          )
          .sort((a, b) => a.z - b.z)[0];
        if (target) {
          p.charge--;
          p.pulse = 0.23;
          p.punch = 4.5;
          target.lockedBy = p.id;
          target.warning = 0.78;
          burst(s, "zap", p.x, p.z, p.id, target.id);
        }
      }
      const top = map.night ? 14 : 13;
      const boost = p.burst ? 11 : p.boost ? 6 : 0;
      const throttle = clamp(a.z || 0, -1, 1);
      const speed =
        top +
        throttle * (throttle < 0 ? 6 : 2.8) +
        boost +
        p.draft * 3 +
        (s.chaos === 1 ? 2.8 : 0);
      const direction = clamp(a.x || 0, -1, 1);
      p.vx = mix(p.vx, direction * 12.6, p.ground ? 0.26 : 0.17);
      p.vz = mix(p.vz, speed, p.burst ? 0.28 : 0.072);
      p.dir = Math.atan2(p.vx * 0.66, Math.max(p.vz, 4));
    }
    if (p.warning) {
      p.warning = Math.max(0, p.warning - dt);
      if (!p.warning) {
        const q = s.players[p.lockedBy];
        if (p.y > 0.7 || p.burst || p.safe) {
          burst(s, "dodge", p.x, p.z, p.id);
          p.boost = 0.7;
        } else {
          q.hits++;
          crash(s, p, Math.sign(p.x - q.x || 1) * 5);
        }
        p.lockedBy = -1;
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.vy -= dt * (s.chaos === 0 ? 20 : 30);
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = p.vy = 0;
      p.ground = true;
      p.hasDived = false;
      p.dive = 0;
      p.grace = 0.1;
    }
    const cx = center(map, p.z),
      w = widthAt(map, p.z) - 0.56;
    if (Math.abs(p.x - cx) > w) {
      const side = Math.sign(p.x - cx);
      p.x = cx + side * w;
      p.vx = -side * 5;
      p.vz = Math.min(p.vz, 7.6);
      p.boost = p.burst = 0;
    }
    const gate = map.floors[p.cp + 1];
    if (gate) {
      // Resolve solid gates on the approach face so the recovery arc
      // carries a stunned racer over the obstacle instead of through it.
      const face =
        gate.kind === "swing"
          ? 1.55
          : gate.kind === "bar" || gate.kind === "fork"
            ? 1
            : 0;
      if (p.z >= gate.z - face) {
        const before = p.falls;
        crossGate(map, s, p, gate);
        if (p.falls > before) {
          p.vy = gate.kind === "swing" ? 12.5 : 9.5;
          p.vz = 3.2;
        }
      }
    }
    p.best = Math.max(p.z, p.best);
  }
  for (const p of active)
    for (const q of active) {
      if (
        q.id <= p.id ||
        p.finish ||
        q.finish ||
        Math.abs(q.z - p.z) > 1 ||
        Math.abs(q.y - p.y) > 1.1 ||
        Math.abs(q.x - p.x) > 1
      )
        continue;
      const sign = Math.sign(q.x - p.x) || 1;
      p.x -= sign * 0.08;
      q.x += sign * 0.08;
      if (s.t >= 3 && p.burst && !q.burst) crash(s, q, sign * 8);
      if (s.t >= 3 && q.burst && !p.burst) crash(s, p, -sign * 8);
    }
  for (const p of active) {
    const c = center(map, p.z),
      w = widthAt(map, p.z) - 0.56;
    p.x = clamp(p.x, c - w, c + w);
  }
  const humans = s.players.filter((p) => !p.bot && !p.out);
  s.over =
    s.t >= s.limit ||
    (map.race &&
      (humans.length ? humans : s.players).every((p) => p.finish || p.out));
  if (s.over && map.night)
    for (const p of s.players) {
      p.score += p.stash;
      p.stash = 0;
    }
}
