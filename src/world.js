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
    name: "Magma Switchback",
    type: "Race",
    hint: "Follow the bends. Jump spikes and dodge the moving crushers.",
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
  {
    name: "Punch Pier",
    type: "Knockout",
    hint: "Dash or punch rivals off the dock. Last pilot with lives wins.",
    time: 75,
    color: "#fd406d",
  },
  {
    name: "Crown Circuit",
    type: "Control",
    hint: "Stand in the moving gold zone. Score one point per second.",
    time: 50,
    color: "#8348ff",
  },
  {
    name: "Glacier Drift",
    type: "Race",
    hint: "Steer across drifting ice. Jump to the next floe early.",
    time: 105,
    color: "#2580ec",
  },
];
export const ratings = [
  "Easy",
  "Hard",
  "Medium",
  "Easy",
  "Hard",
  "Medium",
  "Medium",
  "Hard",
];
export const levels = ["Easy", "Normal", "Hard"];
export function rules(input = {}) {
  const n = (v, min, max, fallback) =>
    Number.isInteger(v) && v >= min && v <= max ? v : fallback;
  return {
    difficulty: n(input?.difficulty, 0, 2, 1),
    capacity: n(input?.capacity, 2, 8, 8),
    bots: input?.bots !== false,
    chaos: input?.chaos !== false,
    lives: n(input?.lives, 1, 5, 3),
    time: [30, 60, 90, 120].includes(input?.time) ? input.time : 0,
  };
}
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
export function mapFor(id, seed, options = {}) {
  const settings = rules(options),
    difficulty = settings.difficulty,
    pace = [0.76, 1, 1.24][difficulty],
    spikes = [];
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
  const race = id < 2 || id === 7;
  if (id === 1) {
    // A chain of hairpins: long east/west paths connected by short landing pads.
    const mirror = rand() < 0.5 ? -1 : 1;
    floor(0, 2, 17, 14);
    let end = 9;
    for (let i = 0; i < 9; i++) {
      let lane = mirror * [3, 6, 3, -1, -5, -2, 2, 6, 3][i];
      const width = [11, 10, 12, 9, 11, 10, 11, 10, 12][i] + (1 - difficulty);
      const depth = i % 3 === 1 ? 20 : 14;
      const gap = 1.65 + 0.29 * difficulty;
      const z = end + gap + depth / 2;
      floor(lane, z, width, depth, "forge");
      end = z + depth / 2;
      if (i % 3 !== 1) {
        const side = i % 2 ? 1 : -1;
        spikes.push({
          x: lane + side * 1.35,
          z: z - 0.7,
          w: width - 3.4,
          phase: rand() * tau,
          speed: 2.38 * pace,
        });
        pickups.push({ x: lane - side * (width / 2 - 1.6), z: z + 2 });
      } else {
        for (let side of [-1, 1])
          ball(lane, z + side * 3, width / 2 - 1, side * (1.7 + rand() * 0.4));
        pads.push({ x: lane, z: end - 3 });
      }
    }
    floor(0, end + 10.5, 18, 17, "goal");
  } else if (id === 7) {
    floor(0, 2, 17, 14);
    let end = 9;
    for (let i = 1; i <= 10; i++) {
      const z = end + 2.1 + 0.28 * difficulty + 5;
      floor(Math.sin(i * 1.32) * 2.6, z, i % 2 ? 9 : 7.8, 10, "ice");
      const f = floors.at(-1);
      f.swing = 1.5 + difficulty * 0.52;
      f.phase = rand() * tau;
      f.speed = pace * 0.94;
      end = z + 5;
      if (i % 2) pickups.push({ x: f.x, z });
    }
    floor(0, end + 10.8, 18, 17, "goal");
  } else if (race) {
    let end = 0;
    for (let i = 0; i < 8; i++) {
      const x = i === 0 ? 0 : Math.round((rand() - 0.5) * 6),
        d = i === 0 ? 17 : 14,
        w = i === 0 ? 17 : 14 - difficulty;
      const z =
        i === 0 ? 3 : end + 1.55 + difficulty * 0.31 + rand() * 0.65 + d / 2;
      floor(x, z, w, d);
      end = z + d / 2;
      if (i === 0 || i % 3 === 0)
        pads.push({ x: x + (i === 0 ? 0 : 3), z: end - 3 });
      if (i % 3 === 1)
        pole(
          x + (i % 2 ? 2 : -2),
          z + 1,
          w * 0.34,
          (rand() > 0.5 ? 1 : -1) * (1.55 + id * 0.45 + rand() * 0.55),
        );
      if (i % 3 === 2) {
        ball(x, z + 1, 4, 1.9 + id * 0.45);
        if (difficulty === 2 && i > 3) ball(x, z - 2.5, 4, -2.3);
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
  } else if (id === 5) {
    floor(0, 0, 17.5, 17.5, "pier");
    for (let v of [-1, 1]) {
      floor(v * 10, 0, 2.5, 7, "wing");
      floor(0, v * 10, 7, 2.5, "wing");
    }
  } else if (id === 6) {
    floor(0, 0, 9, 9, "hub");
    for (let v of [-1, 1]) {
      floor(v * 9.5, 0, 6, 10, "satellite");
      floor(0, v * 9.5, 10, 6, "satellite");
      for (let w of [-1, 1]) floor(v * 8.5, w * 8.5, 7, 7, "satellite");
    }
  } else {
    floor(0, 0, 25, 25, "disc");
    pole(0, 0, 12.3, 1.17);
  }
  for (const h of poles) h.s *= pace;
  for (const h of balls) h.speed *= pace;
  return {
    floors,
    settings,
    spikes,
    pads,
    poles,
    balls,
    pickups,
    race,
    id,
    goal: floors.at(-1).z,
  };
}
export function newMatch(id, seed, humans, count = COUNT, options = {}) {
  const map = mapFor(id, seed, options),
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
        x: map.race
          ? [0, 2, -2, 4, -4, 6, -6, 0][i]
          : (id === 6 ? 9 : 7) * Math.sin(angle),
        z: map.race ? (i === 7 ? -2 : 0) : (id === 6 ? 9 : 7) * Math.cos(angle),
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        dir: 0,
        cp: 0,
        support: 0,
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
        skill: 0.67 + rand() * 0.19 + (map.settings.difficulty - 1) * 0.09,
        lives: map.settings.lives,
        kos: 0,
        hitBy: -1,
        hitAt: -5,
        punch: 0,
        pulse: 0,
        hold: 0,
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
      limit: map.settings.time || modes[id].time,
      settings: map.settings,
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
export function floorX(f, t) {
  return (
    f.x + (f.swing ? f.swing * Math.sin(Math.max(0, t) * f.speed + f.phase) : 0)
  );
}
export function spikeHeight(h, t) {
  return clamp(0.5 + 1.65 * Math.sin(h.speed * t + h.phase), 0, 1) * 1.34;
}
export const zones = [
  [0, 0],
  [9.5, 0],
  [8.5, 8.5],
  [0, 9.5],
  [-8.5, 8.5],
  [-9.5, 0],
  [-8.5, -8.5],
  [0, -9.5],
  [8.5, -8.5],
];
export const zoneAt = (t) =>
  zones[Math.floor(Math.max(0, t) / 5) % zones.length];
export function under(map, state, x, z) {
  if (map.id === 4) return len(x, z) <= state.radius ? 0 : -1;
  return map.floors.findIndex(
    (f, i) =>
      !(state.tiles[i] <= state.t) &&
      Math.abs(x - floorX(f, state.t)) <= f.w / 2 + 0.06 &&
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
    let target = remain < 6 && next ? next : f;
    x = clamp(
      (floorX(target, t + 0.52) +
        Math.sin(p.aim + t * 0.8) * (map.id === 0 ? 2.4 : 1.1) -
        p.x) *
        0.55,
      -1,
      1,
    );
    z = 1;
    jump = !!next && remain < 0.2 + p.skill * 0.7 && p.vz > 3;
    if (next && remain < 0.42 && p.vz > 2) jump = true;
    for (let h of map.spikes)
      if (h.z - p.z > 0 && h.z - p.z < 2.25 && spikeHeight(h, t + 0.25) > 0.05)
        jump = true;
    dash = jump && p.skill > 0.83;
  } else if (map.id === 5) {
    const target = s.players
      .filter((q) => q !== p && !q.out && q.y >= 0)
      .sort((a, b) => len(a.x - p.x, a.z - p.z) - len(b.x - p.x, b.z - p.z))[0];
    if (target) {
      x = target.x - p.x;
      z = target.z - p.z;
      const d = len(x, z);
      if (d < 2.9 && p.punch === 0 && Math.sin(t * 4 + p.id) < p.skill)
        return { x: 0, z: 0, punch: true };
      if (d > 3 && d < 5.5 && len(p.x, p.z) < 6 && Math.sin(t * 3 + p.id) > 0.8)
        dash = true;
      if (len(p.x, p.z) > 7) {
        x = -p.x;
        z = -p.z;
      }
    }
  } else if (map.id === 6) {
    const [tx, tz] = zoneAt(t);
    x = tx - p.x;
    z = tz - p.z;
    if (len(x, z) < 1) return {};
    if (
      under(
        map,
        s,
        p.x + (x / len(x, z)) * 1.28,
        p.z + (z / len(x, z)) * 1.28,
      ) < 0
    ) {
      jump = true;
      dash = len(x, z) > 6;
    }
    if (len(x, z) < 2.8 && !p.punch) return { punch: true };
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
function strike(p, x, z, force = 13) {
  if (p.safe) return;
  if (p.shield) {
    p.shield = false;
    p.safe = 1.1;
    return;
  }
  const k = force / Math.max(len(x, z), 0.1);
  p.vx = x * k;
  p.vz = z * k;
  p.vy = 6;
  p.stun = 0.27;
  p.safe = 0.88;
  p.ground = false;
  p.burst = 0;
  p.grace = 0;
}
// Hazards stay solid during damage immunity. Test the swept path in short
// substeps and project each overlap back onto the nearest collision surface.
export const hull = 0.525;
export function collide(
  map,
  p,
  t,
  fromX = p.x,
  fromZ = p.z,
  fromY = p.y,
  dt = DT,
) {
  if (
    p.y < -0.15 ||
    (!map.poles.length && !map.balls.length && !map.spikes.length)
  )
    return;
  const vx = p.x - fromX,
    vz = p.z - fromZ;
  const motion =
    map.id === 4 ? Math.abs(map.poles[0]?.s || 0) * 12.3 * (1 + 0.028 * t) : 24;
  const count = Math.max(1, Math.ceil((len(vx, vz) + dt * motion) / 0.38));
  p.x = fromX;
  p.z = fromZ;
  function push(x, z, r, fx = 0, fz = -1) {
    let dx = p.x - x,
      dz = p.z - z,
      d = len(dx, dz);
    if (d >= r) return;
    const nx = d > 0.00001 ? dx / d : fx,
      nz = d > 0.00001 ? dz / d : fz;
    p.x = x + nx * r;
    p.z = z + nz * r;
    const inward = p.vx * nx + p.vz * nz;
    if (inward < 0) {
      p.vx -= inward * nx;
      p.vz -= inward * nz;
    }
    strike(p, nx, nz);
    p.burst = 0;
  }
  for (let j = 1; j <= count; j++) {
    const tm = t - dt * (1 - j / count),
      y = fromY + ((p.y - fromY) * j) / count;
    p.x += vx / count;
    p.z += vz / count;
    if (y > 1.74) continue;
    for (const h of map.poles) {
      if (Math.abs(p.z - h.z) > h.r + 1.2) continue;
      if (y < 1.56) push(h.x, h.z, 0.58 + hull);
      const a = angleOf(h, tm, map.id),
        c = Math.cos(a),
        s = Math.sin(a);
      const l = clamp((p.x - h.x) * c + (p.z - h.z) * s, -h.r, h.r);
      const end = Math.abs(l) > h.r - 0.35;
      if (y < (end ? 0.92 : 0.845)) {
        const side = Math.sign(l * h.s) || 1;
        push(
          h.x + c * l,
          h.z + s * l,
          (end ? 0.38 : 0.3) + hull,
          -s * side,
          c * side,
        );
      }
    }
    for (const h of map.balls) {
      if (Math.abs(p.z - h.z) > 1.52) continue;
      const dy = Math.max(0, y - 0.78);
      if (dy < 0.96)
        push(ballX(h, tm), h.z, hull + Math.sqrt(0.96 ** 2 - dy ** 2));
    }
    for (const h of map.spikes) {
      if (Math.abs(p.z - h.z) > 0.96 || y >= spikeHeight(h, tm)) continue;
      const px = clamp(p.x, h.x - h.w / 2, h.x + h.w / 2);
      push(px, h.z, hull + 0.34, 0, p.z >= h.z ? 1 : -1);
    }
  }
}
export function ranking(map, s) {
  const val = (p) =>
    map.race
      ? p.finish
        ? 10000 - p.finish
        : p.best
      : map.id === 5
        ? p.out
          ? p.out
          : 1000 + p.lives * 100 + p.kos
        : map.id === 3 || map.id === 6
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
  s.chaos =
    map.settings.chaos && phase >= 0 && (t - 7) % 13 < 6
      ? s.order[phase % 4]
      : -1;
  if (map.id === 4) s.radius = 12.5 - 8.1 * clamp(t / s.limit, 0, 1);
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
      "punch",
      "pulse",
    ])
      p[key] = Math.max(p[key] - dt, 0);
    if (
      input.punch &&
      !p.stun &&
      !p.punch &&
      p.y >= 0 &&
      (map.id === 5 || map.id === 6)
    ) {
      p.punch = 3.4;
      p.pulse = 0.26;
      for (const q of s.players) {
        if (q === p || q.out || q.safe || q.y < 0 || Math.abs(p.y - q.y) > 1.4)
          continue;
        const x = q.x - p.x,
          z = q.z - p.z;
        if (len(x, z) < 3.1) {
          strike(q, x, z, 22);
          q.stun = 0.34;
          q.hitBy = p.id;
          q.hitAt = t;
        }
      }
    }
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
          k = p.ground ? (map.id === 7 ? 0.085 : 0.29) : 0.12;
        p.vx += ((x * speed) / n - p.vx) * k;
        p.vz += ((z * speed) / n - p.vz) * k;
      }
    }
    const ox = p.x,
      oz = p.z;
    if (map.id === 7 && p.ground) {
      const f = map.floors[p.support];
      p.x += floorX(f, t) - floorX(f, t - dt);
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const prev = p.y;
    p.vy -= dt * (s.chaos === 0 ? 17 : 30);
    p.y += p.vy * dt;
    collide(map, p, t, ox, oz, prev);
    const idx = under(map, s, p.x, p.z);
    p.ground = idx >= 0 && p.y <= 0 && prev >= -0.001;
    if (p.ground) {
      p.y = p.vy = 0;
      p.grace = 0.1;
      if (map.race) {
        p.cp = Math.max(p.cp, idx);
        p.support = idx;
        if (p.z >= map.goal) {
          p.finish = t;
          continue;
        }
      }
      if (map.id === 6) {
        const [zx, zz] = zoneAt(t);
        if (len(p.x - zx, p.z - zz) <= 2.65) {
          p.hold += dt;
          p.score = Math.floor(p.hold + 0.00001);
        }
      }
      if (map.id === 2 && !s.tiles[idx])
        s.tiles[idx] = Math.max(
          1.55,
          t + [1.35, 0.94, 0.64][map.settings.difficulty],
        );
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
      if (map.id === 5) {
        p.lives--;
        if (p.hitBy >= 0 && t - p.hitAt <= 3) s.players[p.hitBy].kos++;
        p.hitBy = -1;
      }
      if (map.id === 2 || map.id === 4 || (map.id === 5 && !p.lives)) {
        p.out = t;
        continue;
      }
      const f = map.floors[p.cp];
      Object.assign(p, {
        x: floorX(f, t),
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
      if (a.burst && !b.burst && !b.safe) {
        strike(b, dx, dz, map.id === 5 ? 21 : 13);
        b.hitBy = a.id;
        b.hitAt = t;
      } else if (b.burst && !a.burst && !a.safe) {
        strike(a, -dx, -dz, map.id === 5 ? 21 : 13);
        a.hitBy = b.id;
        a.hitAt = t;
      } else {
        const r = ((0.86 - d) * 0.28) / d;
        a.x -= dx * r;
        a.z -= dz * r;
        b.x += dx * r;
        b.z += dz * r;
      }
    }

  for (const p of s.players)
    if (!p.out && !p.finish) collide(map, p, t, p.x, p.z, p.y, 0);
  const humans = s.players.filter((p) => !p.bot);
  const survival = map.id === 2 || map.id === 4 || map.id === 5;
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
