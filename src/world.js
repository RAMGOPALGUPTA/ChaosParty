// Shared deterministic simulation. World coordinates: +x right, +z down the course, +y up.
export const DT = 1 / 60,
  COUNT = 8;
export const modes = [
  {
    name: "Sky Sprint",
    type: "Race",
    hint: "Leap the gaps and beat the pack to the arch.",
    time: 90,
    color: "#05b5fe",
  },
  {
    name: "Magma Run",
    type: "Race",
    hint: "Dodge the bumpers. Banks of arrows boost your speed.",
    time: 105,
    color: "#fc5754",
  },
  {
    name: "Tile Tumble",
    type: "Survival",
    hint: "Tiles break under your feet. Keep moving!",
    time: 55,
    color: "#9663ff",
  },
  {
    name: "Spark Rush",
    type: "Collect",
    hint: "Grab the most stars before time runs out.",
    time: 45,
    color: "#ffad15",
  },
  {
    name: "Spin Cycle",
    type: "Survival",
    hint: "Jump the rotating beams and stay inside the ring.",
    time: 60,
    color: "#00c5a5",
  },
];
export const roster = ["Blaze", "Mochi", "Orbit", "Pickle", "Echo", "Frost"];
export const events = [
  "Moon gravity",
  "Turbo feet",
  "Dash frenzy",
  "Super jumps",
];
export const trails = ["Classic", "Bubblegum", "Aurora", "Sunburst", "Prism"];
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const len = Math.hypot,
  tau = Math.PI * 2;
export function mapFor(id, seed) {
  const rand = random(seed),
    floors = [],
    pads = [],
    poles = [],
    balls = [],
    pickups = [];
  const floor = (x, z, w, d, kind = "road") =>
    floors.push({ x, z, w, d, kind });
  const pole = (x, z, r, s) => poles.push({ x, z, r, s });
  const ball = (x, z, travel, speed) => balls.push({ x, z, travel, speed });
  const race = id < 2;
  if (race) {
    let end = 0;
    for (let i = 0; i < (id === 0 ? 9 : 11); i++) {
      const x = i === 0 ? 0 : Math.round((rand() - 0.5) * 6),
        d = i === 0 ? 17 : 14,
        w = i === 0 ? 17 : 12;
      const z = i === 0 ? 3 : end + 2.15 + rand() * 0.95 + d / 2;
      floor(x, z, w, d);
      end = z + d / 2;
      if (i === 0 || i % 3 === 0)
        pads.push({ x: x + (i === 0 ? 0 : 3), z: end - 3 });
      if (i % 3 === 1 || (i === 0 && id === 1))
        pole(
          x,
          z + 1,
          w * 0.49,
          (rand() > 0.5 ? 1 : -1) * (1.55 + id * 0.45 + rand() * 0.55),
        );
      if (i % 3 === 2 || (id === 1 && i % 3 === 0)) {
        ball(x, z + 1, 4, 1.9 + id * 0.45);
        if (id === 1 || i > 3) ball(x, z - 2.5, 4, -2.3);
      }
      if (i > 0 && i % 3 === 0) {
        ball(x - 3, z, 1.8, 2.5);
        ball(x + 3, z, 1.8, -2.5);
      }
      pickups.push({ x: x + (i % 2 ? -3 : 3), z: end - 2 });
    }
    floor(0, end + 11, 18, 17, "goal");
  } else if (id === 2) {
    for (let x = -5; x <= 5; x++)
      for (let z = -5; z <= 5; z++)
        if (Math.abs(x) + Math.abs(z) < 10)
          floor(x * 2.4, z * 2.4, 2.38, 2.38, "tile");
  } else if (id === 3) {
    floor(0, 0, 26, 26);
    for (let x of [-6, 6])
      for (let z of [-6, 6]) pole(x, z, 5, Math.sign(x * z) * 1.65);
    for (let i = 0; i < 15; i++)
      pickups.push({ x: rand() * 23 - 11.5, z: rand() * 23 - 11.5 });
  } else {
    floor(0, 0, 25, 25, "disc");
    pole(0, 0, 12.3, 1.17);
  }
  return {
    floors,
    pads,
    poles,
    balls,
    pickups,
    race,
    id,
    goal: floors.at(-1).z,
  };
}
export function newMatch(id, seed, humans, count = COUNT) {
  const map = mapFor(id, seed),
    rand = random(seed + 17);
  const players = Array.from(
    { length: Math.max(count, humans.length) },
    (_, i) => {
      const angle = (tau * i) / Math.max(count, humans.length);
      return {
        name: ["Nova", "Zippy", "Pixel", "Boba", "Rex", "Kiwi", "Lumi", "Taco"][
          i
        ],
        skin: (i + seed) % roster.length,
        trail: 0,
        ...humans[i],
        id: i,
        bot: !humans[i],
        x: map.race ? [0, 2, -2, 4, -4, 6, -6, 0][i] : 7 * Math.sin(angle),
        z: map.race ? (i === 7 ? -2 : 0) : 7 * Math.cos(angle),
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        dir: 0,
        cp: 0,
        ground: true,
        grace: 0.11,
        buffer: 0,
        cool: 0,
        burst: 0,
        boost: 0,
        stun: 0,
        safe: 0,
        score: 0,
        shield: false,
        best: 0,
        out: 0,
        finish: 0,
        falls: 0,
        skill: 0.63 + rand() * 0.24,
        aim: angle,
        decision: 0,
      };
    },
  );
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    let j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    map,
    state: {
      players,
      t: -3,
      limit: modes[id].time,
      order,
      chaos: -1,
      radius: 12.5,
      tiles: {},
      stars: map.pickups.map((p) => ({ ...p, ready: 0 })),
      over: false,
    },
  };
}
export function angleOf(p, t, id) {
  return p.s * t * (id === 4 ? 1 + t * 0.014 : 1);
}
export function ballX(p, t) {
  return p.x + p.travel * Math.sin(t * p.speed);
}
export function under(map, state, x, z) {
  if (map.id === 4) return len(x, z) <= state.radius ? 0 : -1;
  return map.floors.findIndex(
    (f, i) =>
      !(state.tiles[i] <= state.t) &&
      Math.abs(x - f.x) <= f.w / 2 + 0.06 &&
      Math.abs(z - f.z) <= f.d / 2 + 0.06,
  );
}
function beamDist(p, x, z, a) {
  const dx = x - p.x,
    dz = z - p.z,
    c = Math.cos(a),
    s = Math.sin(a),
    l = clamp(dx * c + dz * s, -p.r, p.r);
  return len(dx - l * c, dz - l * s);
}
function driveBot(p, map, s) {
  let x = 0,
    z = 0,
    jump = false,
    dash = false;
  const t = s.t;
  if (map.race) {
    const f = map.floors[p.cp],
      next = map.floors[p.cp + 1],
      remain = f.z + f.d / 2 - p.z;
    let target = remain < 5 && next ? next : f;
    x = clamp((target.x + Math.sin(p.aim + t * 0.8) * 1.9 - p.x) * 0.55, -1, 1);
    z = 1;
    jump = !!next && remain < 0.48 + p.skill && p.vz > 4;
    dash = jump && p.skill > 0.83;
  } else if (map.id === 3) {
    const d = (a) => len(a.x - p.x, a.z - p.z);
    const target = s.stars
      .filter((a) => a.ready <= t)
      .sort((a, b) => d(a) - d(b))[0];
    if (target) {
      x = target.x - p.x;
      z = target.z - p.z;
    }
  } else {
    if (t >= p.decision) {
      p.decision = t + 0.24 + p.skill * 0.25;
      p.aim += 1.35 * Math.sin(t * 4 + p.id * 3);
      if (len(p.x, p.z) > (map.id === 4 ? s.radius - 3.2 : 8.5))
        p.aim = Math.atan2(-p.z, -p.x) + 0.58;
      if (map.id === 2) {
        let best = -1e6;
        for (let i = 0; i < 12; i++) {
          const a = p.aim + (i * tau) / 12;
          let score = Math.cos(a - p.aim) * 2;
          for (let j = 1; j < 5; j++) {
            let idx = under(
              map,
              s,
              p.x + j * 1.25 * Math.cos(a),
              p.z + j * 1.25 * Math.sin(a),
            );
            score += idx < 0 ? -1 : s.tiles[idx] ? -0.5 : 1;
          }
          if (score > best) {
            best = score;
            p.heading = a;
          }
        }
      }
    }
    const a = map.id === 2 ? p.heading : p.aim;
    x = Math.cos(a);
    z = Math.sin(a);
    if (map.id === 2) jump = under(map, s, p.x + x * 1.7, p.z + z * 1.7) < 0;
  }
  if (p.skill > 0.71 && Math.sin(p.id + t * 2) < p.skill)
    for (let h of map.poles)
      if (
        beamDist(
          h,
          p.x + p.vx * 0.22,
          p.z + p.vz * 0.22,
          angleOf(h, t + 0.22, map.id),
        ) < 1.05
      )
        jump = true;
  for (let h of map.balls)
    if (len(ballX(h, t + 0.21) - p.x, h.z - p.z - p.vz * 0.22) < 1.6)
      jump = true;
  const k = p.skill / Math.max(len(x, z), 0.1);
  return { x: x * k, z: z * k, jump, dash };
}
function strike(p, x, z) {
  if (p.safe) return;
  if (p.shield) {
    p.shield = false;
    p.safe = 1.1;
    return;
  }
  const k = 13 / Math.max(len(x, z), 0.1);
  p.vx = x * k;
  p.vz = z * k;
  p.vy = 6;
  p.stun = 0.27;
  p.safe = 0.88;
  p.ground = false;
  p.burst = 0;
  p.grace = 0;
}
export function ranking(map, s) {
  const val = (p) =>
    map.race
      ? p.finish
        ? 10000 - p.finish
        : p.best
      : map.id === 3
        ? p.score
        : p.out || s.t + 1;
  return [...s.players].sort((a, b) => val(b) - val(a) || a.id - b.id);
}
export function step({ map, state: s }, inputs) {
  if (s.over) return;
  const dt = DT;
  s.t += dt;
  const t = s.t;
  if (t < 0) return;
  const phase = Math.floor((t - 7) / 13);
  s.chaos = phase >= 0 && (t - 7) % 13 < 6 ? s.order[phase % 4] : -1;
  if (map.id === 4) s.radius = 12.5 - t * 0.135;
  for (const p of s.players) {
    if (p.out || p.finish) continue;
    const input = p.bot ? driveBot(p, map, s) : inputs[p.id] || {};
    const x = input.x || 0,
      z = input.z || 0,
      n = Math.max(1, len(x, z));
    for (let key of [
      "cool",
      "burst",
      "boost",
      "safe",
      "stun",
      "grace",
      "buffer",
    ])
      p[key] = Math.max(p[key] - dt, 0);
    if (input.jump) p.buffer = 0.14;
    if (p.buffer && p.grace && !p.stun) {
      p.y = Math.max(0, p.y);
      p.vy = s.chaos === 3 ? 14 : 10.6;
      p.grace = p.buffer = 0;
      p.ground = false;
    }
    if (!p.stun && p.y > -0.6) {
      if (x || z) p.dir = Math.atan2(x, z);
      if (input.dash && !p.cool) {
        p.cool = s.chaos === 2 ? 0.64 : 2.35;
        p.burst = 0.15;
        p.vx = 22 * Math.sin(p.dir);
        p.vz = 22 * Math.cos(p.dir);
      }
      if (!p.burst) {
        const speed = p.boost ? 14 : s.chaos === 1 ? 11.5 : 8.7,
          k = p.ground ? 0.29 : 0.12;
        p.vx += ((x * speed) / n - p.vx) * k;
        p.vz += ((z * speed) / n - p.vz) * k;
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const prev = p.y;
    p.vy -= dt * (s.chaos === 0 ? 17 : 30);
    p.y += p.vy * dt;
    const idx = under(map, s, p.x, p.z);
    p.ground = idx >= 0 && p.y <= 0 && prev >= -0.001;
    if (p.ground) {
      p.y = p.vy = 0;
      p.grace = 0.1;
      if (map.race) {
        p.cp = Math.max(p.cp, idx);
        if (p.z >= map.goal) {
          p.finish = t;
          continue;
        }
      }
      if (map.id === 2 && !s.tiles[idx])
        s.tiles[idx] = Math.max(1.55, t + 0.94);
      if (
        map.pads.some(
          (a) => Math.abs(p.x - a.x) < 1.6 && Math.abs(p.z - a.z) < 1.2,
        )
      )
        p.boost = 0.58;
    }
    if (p.y >= 0) p.best = Math.max(p.best, p.z);
    if (p.y < -5) {
      p.falls++;
      if (map.id === 2 || map.id === 4) {
        p.out = t;
        continue;
      }
      const f = map.floors[p.cp];
      Object.assign(p, {
        x: f.x,
        z: map.race ? f.z - f.d / 2 + 2 : 0,
        y: 1.4,
        vx: 0,
        vy: 0,
        vz: 0,
        safe: 1.1,
        boost: 0,
        stun: 0,
        burst: 0,
        dir: 0,
      });
      continue;
    }
    if (p.y > -0.1 && p.y < 1.1 && !p.safe) {
      for (let h of map.poles) {
        const a = angleOf(h, t, map.id);
        if (beamDist(h, p.x, p.z, a) < 0.67) {
          const f =
            Math.sign(
              ((p.x - h.x) * Math.cos(a) + (p.z - h.z) * Math.sin(a)) * h.s,
            ) || 1;
          strike(p, -Math.sin(a) * f, Math.cos(a) * f);
          break;
        }
      }
      for (let h of map.balls) {
        let dx = p.x - ballX(h, t),
          dz = p.z - h.z;
        if (len(dx, dz) < 1.32) strike(p, dx, dz);
      }
    }
    for (let a of s.stars)
      if (
        a.ready <= t &&
        Math.abs(p.y - 0.75) < 1.55 &&
        len(a.x - p.x, a.z - p.z) < 1.12
      ) {
        p.score++;
        if (map.race) p.shield = true;
        a.ready = t + (map.race ? 9 : 1.6);
        if (!map.race) {
          const rand = random(Math.round(t * 6000) + p.id);
          a.x = rand() * 23 - 11.5;
          a.z = rand() * 23 - 11.5;
        }
      }
  }
  // Soft player contacts. Dashing pushes rivals while ordinary contact separates them gently.
  for (let a of s.players)
    for (let b of s.players) {
      if (
        a.id >= b.id ||
        a.out ||
        b.out ||
        a.finish ||
        b.finish ||
        a.y < 0 ||
        b.y < 0 ||
        Math.abs(a.y - b.y) > 1.18
      )
        continue;
      let dx = b.x - a.x,
        dz = b.z - a.z,
        d = len(dx, dz);
      if (d > 0.86 || !d) continue;
      if (a.burst && !b.burst && !b.safe) strike(b, dx, dz);
      else if (b.burst && !a.burst && !a.safe) strike(a, -dx, -dz);
      else {
        const r = ((0.86 - d) * 0.28) / d;
        a.x -= dx * r;
        a.z -= dz * r;
        b.x += dx * r;
        b.z += dz * r;
      }
    }

  const humans = s.players.filter((p) => !p.bot);
  const survival = map.id === 2 || map.id === 4;
  s.over =
    t >= s.limit ||
    (map.race && humans.length > 0 && humans.every((p) => p.finish)) ||
    (survival && s.players.filter((p) => !p.out).length <= 1);
  // Simulate remaining bots without making eliminated players watch the whole round.
  if (
    !s.over &&
    survival &&
    humans.length &&
    humans.every((p) => p.out) &&
    !s.resolving
  ) {
    s.resolving = true;
    while (!s.over) step({ map, state: s }, []);
    delete s.resolving;
  }
}
