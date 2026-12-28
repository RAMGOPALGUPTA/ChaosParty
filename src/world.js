import { rallyMap, rallyPilot, rallyTick } from "./rally.js";
import {
  arenaFloors,
  arenaState,
  botArena,
  burst,
  combat,
  floorZ,
  gateAt,
  islandSafe,
  lavaPhase,
  newModes,
  stocked,
  tickDirector,
  tickFuse,
} from "./arenas.js";
import { strike, attack, grapple, carryPose, tumble } from "./combat.js";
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
  ...newModes,
  {
    name: "Canyon Rally",
    type: "Endurance",
    time: 210,
    color: "#f85a12",
    hint: "Steer through gold gates. Jump red bars. Take the green lane for a shield.",
  },
  {
    name: "Midnight Rush",
    type: "Score rally",
    time: 150,
    color: "#885aff",
    hint: "Chain rings and bank points at arches. Crashes cost half your unbanked points.",
  },
  {
    name: "Candy Carnival",
    type: "Bounce race",
    time: 100,
    color: "#ff37a2",
    hint: "Hit the mint spring pads. Land a dive on one for an extra kick!",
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
  "Medium",
  "Hard",
  "Hard",
  "Medium",
  "Hard",
  "Medium",
];
export const levels = ["Easy", "Normal", "Hard"];
export function rules(input = {}) {
  const n = (v, min, max, fallback) =>
    Number.isInteger(v) && v >= min && v <= max ? v : fallback;
  return {
    ...([3, 5].includes(input?.series) ? { series: input.series } : {}),
    difficulty: n(input?.difficulty, 0, 2, 1),
    capacity: n(input?.capacity, 2, 8, 8),
    bots: input?.bots !== false,
    chaos: input?.chaos !== false,
    lives: n(input?.lives, 1, 5, 3),
    time: [30, 60, 90, 120].includes(input?.time) ? input.time : 0,
  };
}
export const roster = [
  "Blaze",
  "Mochi",
  "Orbit",
  "Pickle",
  "Echo",
  "Frost",
  "Remix",
  "Sunny",
  "Chomp",
  "Bao",
  "Cosmo",
  "Flare",
  "Glitch",
];
export const events = [
  "Moon gravity",
  "Turbo feet",
  "Dash frenzy",
  "Super jumps",
  "Mega punch",
  "Meteor shower",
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
  if (id === 11 || id === 12) return rallyMap(id, seed, settings);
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
  const race = id < 2 || id === 7 || id === 13;
  if (id === 13) {
    // Alternate cake launches and slaloms. Every gap is also clearable
    // with a normal jump if the player misses the trampoline.
    const direction = rand() > 0.5 ? 1 : -1;
    let edge = -6;
    for (let i = 0; i < 13; i++) {
      const wide = i === 0 || i === 12;
      const x = wide
        ? 0
        : direction * [0, 1, 4, 3, 0, -3, -4, -2, 2, 4, 2, -1][i];
      const d = wide ? 18 : i % 3 === 1 ? 19 : 14;
      const w = wide ? 18 : 15 - difficulty - (i % 3 === 0 ? 2 : 0);
      const z = edge + d / 2;
      floor(x, z, w, d, i === 12 ? "goal" : "frosting");
      edge += d;
      const side = i % 2 === 1 ? -1 : 1;
      if (i === 0 || (i % 3 === 0 && i < 12)) {
        pads.push({ spring: true, x, z: edge - 2.5 });
        pickups.push({ x: x + 4.25 * side, z: edge - 3.4 });
      } else if (i % 3 === 1) {
        pole(x + side * 2.1, z + 1, 4.42, side * (1.31 + rand() * 0.45));
        pickups.push({ x: x - side * 3.8, z: z + 1.4 });
      } else if (i < 12) {
        ball(x, z - 2.85, w * 0.36, side * 1.72);
        if (difficulty === 2) ball(x, z + 2, w * 0.31, -side * 2);
        pads.push({ x: x - side * 2.7, z: edge - 2.8 });
      }
      edge += i % 3 === 0 ? 3.28 + difficulty * 0.2 : 1.34 + rand() * 0.64;
    }
  } else if (id >= 8) arenaFloors(id, floor);
  else if (id === 1) {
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
        ...(map.rally ? rallyPilot() : {}),
        ...humans[i],
        id: i,
        bot: !humans[i],
        x:
          id === 9
            ? map.floors[i % 3].x
            : id === 10
              ? Math.round(Math.sin(angle) * 2) * 4.75
              : map.race || map.rally
                ? [0, 2, -2, 4, -4, 6, -6, 0][i]
                : (id === 6 ? 9 : 7) * Math.sin(angle),
        z:
          id === 9
            ? Math.floor(i / 3) * 5 - 5
            : id === 10
              ? Math.round(Math.cos(angle) * 2) * 4.75
              : map.race || map.rally
                ? i === 7
                  ? -2
                  : 0
                : (id === 6 ? 9 : 7) * Math.cos(angle),
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        dir: 0,
        cp: 0,
        support: id === 9 ? i % 3 : 0,
        carry: -1,
        heldBy: -1,
        grip: 0,
        escape: 0,
        reach: 0,
        swing: 0,
        throws: 0,
        hits: 0,
        tags: 0,
        power: 0,
        hasDived: false,
        dive: 0,
        jet: 0,
        spinX: 0,
        spinZ: 0,
        rollX: 0,
        rollZ: 0,
        impact: 0,
        heat: 0,
        impactTime: -10,
        recover: 0,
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
      ...arenaState(id, seed),
      ...(map.settings.series
        ? { tour: makeTour(id, seed, players.length, map.settings.series) }
        : {}),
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
  if (map.rally) return 0;
  if (map.id === 4) return len(x, z) <= state.radius ? 0 : -1;
  return map.floors.findIndex(
    (f, i) =>
      !(state.tiles[i] <= state.t) &&
      Math.abs(x - floorX(f, state.t)) <= f.w / 2 + 0.06 &&
      Math.abs(z - floorZ(f, state.t)) <= f.d / 2 + 0.06,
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
  if (
    p.stun &&
    p.stun < 0.22 &&
    !p.cool &&
    Math.sin(t * 3.6 + p.id) > 1.42 - p.skill
  )
    return { x: -Math.sign(p.vx), z: -Math.sign(p.vz), dash: true };
  if (p.heldBy >= 0) {
    const a = s.players[p.heldBy];
    return {
      jump: p.skill > 0.72 && a.grip < 0.82 && Math.floor(t * 60) % 10 === 0,
    };
  }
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
    if (map.id === 13) {
      const pad = map.pads.find((a) => a.spring && a.z > p.z && a.z - p.z < 8);
      if (pad) x = clamp((pad.x - p.x) * 0.72, -1, 1);
      const roller = map.balls.find((b) => b.z - p.z > 0 && b.z - p.z < 8);
      if (roller) {
        const side =
          ballX(roller, t + Math.min(0.8, (roller.z - p.z) / 8)) > f.x ? -1 : 1;
        x = clamp((f.x + side * 3.45 - p.x) * 0.72, -1, 1);
        if (
          roller.z - p.z > 2.35 &&
          roller.z - p.z < 3.46 &&
          Math.abs(ballX(roller, t + 0.27) - p.x) < 2.15
        )
          jump = true;
      }
      if (next && remain < 0.54 && p.vz > 2.2) jump = true;
      if (next && remain < 1.5) x = clamp(x, -0.43, 0.43);
      if (next && remain < 0.84 && p.falls > 1 && p.ground) dash = jump = true;
      if (
        map.poles.some(
          (h) =>
            Math.abs(h.z - p.z) < 5 &&
            beamDist(h, p.x, p.z + 1.9, angleOf(h, t + 0.21, 13)) < 1.12,
        )
      )
        jump = true;
    }
  } else if (map.id === 5 || map.id >= 8) {
    return botArena(p, map, s);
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
  return {
    x: x * k,
    z: z * k,
    jump,
    dash,
    dive:
      map.race &&
      !p.ground &&
      p.vy < 0 &&
      p.y > 0.5 &&
      (p.skill > 0.79 || (map.id === 13 && p.falls >= 2)) &&
      under(map, s, p.x, p.z) < 0,
  };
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
  if (s.tour?.finished) return s.tour.order.map((i) => s.players[i]);
  const val = (p) =>
    map.night
      ? p.score * 10000 + p.best
      : map.race
        ? p.finish
          ? 10000 - p.finish
          : p.best
        : map.id === 9
          ? p.kos * 1000 + p.hits - p.falls * 0.1
          : stocked(map.id)
            ? p.out
              ? p.out
              : 1000 +
                p.lives * 100 +
                p.kos * 3 +
                p.tags * 0.04 +
                p.hits * 0.001
            : map.id === 3 || map.id === 6
              ? p.score
              : p.out || s.t + 1;
  return [...s.players].sort((a, b) => val(b) - val(a) || a.id - b.id);
}
function simulate({ map, state: s }, inputs) {
  if (s.over) return;
  const dt = DT;
  s.t += dt;
  const t = s.t;
  if (t < 0) return;
  if (map.rally) return rallyTick(map, s, inputs, dt);
  tickDirector(map, s, strike);
  if (map.id === 8) tickFuse(s, strike);
  if (map.id === 10) {
    const f = lavaPhase(s);
    s.tiles = {};
    if (f.hot)
      map.floors.forEach((_, i) => {
        if (!islandSafe(s.seed, i, f.wave)) s.tiles[i] = t;
      });
  }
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
      "recover",
      "pulse",
      "power",
      "jet",
      "dive",
      "reach",
      "swing",
      "grip",
    ])
      p[key] = Math.max(p[key] - dt, 0);
    if (t - p.impactTime > 4) p.heat = Math.max(0, p.heat - 13 * dt);
    tumble(p, dt);
    if ((x || z) && !p.stun) p.dir = Math.atan2(x, z);
    if (combat(map.id)) {
      const held = p.heldBy >= 0;
      grapple(s, p, input);
      if (held) continue;
    }
    if (input.dash && p.stun && !p.cool) p.recover = 0.14;
    if (
      p.recover &&
      !p.cool &&
      p.stun > 0 &&
      p.stun < 0.245 &&
      p.y > 0 &&
      p.heldBy < 0
    ) {
      p.recover = 0;
      p.stun = 0;
      p.vy = 5.2;
      p.cool = 2.35;
      p.burst = 0.09;
      p.vx = (x * 9) / n;
      p.vz = (z * 9) / n;
      p.spinX = p.spinZ = 0;
      burst(s, "save", p.x, p.z, p.id);
    }
    if (
      input.dive &&
      !p.ground &&
      !p.grace &&
      !p.hasDived &&
      !p.stun &&
      p.y > -0.48 &&
      p.carry === -1
    ) {
      p.hasDived = true;
      p.dive = 0.32;
      p.vy = Math.max(p.vy * 0.24, 2.65);
      p.vx = 16 * Math.sin(p.dir);
      p.vz = 16 * Math.cos(p.dir);
      p.burst = 0.19;
      burst(s, "dive", p.x, p.z, p.id);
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
      if (input.dash && !p.cool && !p.dive && p.carry < 0) {
        p.cool = s.chaos === 2 || p.jet ? 0.64 : 2.35;
        p.burst = 0.15;
        p.vx = 22 * Math.sin(p.dir);
        p.vz = 22 * Math.cos(p.dir);
      }
      if (!p.burst) {
        const speed =
            p.carry >= 0
              ? 5.2
              : p.boost
                ? 14
                : s.fuse?.owner === p.id
                  ? 10.8
                  : s.chaos === 1
                    ? 11.5
                    : 8.7,
          k = p.ground ? (map.id === 7 ? 0.085 : 0.36) : p.dive ? 0.04 : 0.14;
        p.vx += ((x * speed) / n - p.vx) * k;
        p.vz += ((z * speed) / n - p.vz) * k;
      }
    }
    const ox = p.x,
      oz = p.z;
    if ((map.id === 7 || map.id === 9) && p.ground) {
      const f = map.floors[p.support];
      p.x += floorX(f, t) - floorX(f, t - dt);
      p.z += floorZ(f, t) - floorZ(f, t - dt);
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const prev = p.y;
    p.vy -= dt * (s.chaos === 0 ? 17 : 30);
    p.y += p.vy * dt;
    collide(map, p, t, ox, oz, prev);
    if (map.id === 8) {
      for (const axis of ["x", "z"]) {
        if (Math.abs(p[axis]) <= 11.34) continue;
        const direction = Math.sign(p[axis]);
        p[axis] = direction * 11.34;
        p["v" + axis] =
          -direction * Math.max(6, Math.abs(p["v" + axis]) * 0.82);
        if (p.stun || p.burst) {
          p.stun = 0.09;
          p.burst = 0;
          burst(s, "bank", p.x, p.z, p.id);
        }
      }
    }
    if (map.id === 9) {
      const gate = gateAt(s);
      if (
        Math.abs(p.x - map.floors[gate.lane].x) < 3.68 &&
        Math.abs(p.z - gate.z) < 0.88 &&
        p.y < 1.02 &&
        p.y >= -0.08
      ) {
        p.z = gate.z - 0.89;
        strike(p, 0.15, -1, 16);
      }
    }
    for (const item of s.boxes) {
      if (
        item.ready > t ||
        p.y > 1.7 ||
        p.y < -0.1 ||
        len(p.x - item.x, p.z - item.z) > 1.38
      )
        continue;
      if (item.kind === 0) p.shield = true;
      if (item.kind === 1) p.power = 8;
      if (item.kind === 2) {
        p.jet = 8;
        p.cool = 0;
      }
      burst(s, "bonus", item.x, item.z, p.id, item.kind);
      item.ready = t + 9;
      item.kind = (item.kind + 1) % 3;
    }
    const idx = under(map, s, p.x, p.z);
    p.ground = idx >= 0 && p.y <= 0 && prev >= -0.001;
    if (p.ground) {
      p.support = idx;
      p.hasDived = false;
      const slam = p.dive > 0;
      if (p.dive > 0) {
        burst(s, "land", p.x, p.z, p.id);
        p.dive = 0;
      }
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
      for (const pad of map.pads) {
        if (pad.spring) {
          if (
            len(p.x - pad.x, p.z - pad.z) > 2.13 ||
            p.stun ||
            p.z <= (p.lastBounce ?? -1)
          )
            continue;
          p.lastBounce = pad.z + 2.14;
          p.ground = false;
          p.grace = p.buffer = 0;
          p.vy = slam ? 15.6 : 13.6;
          p.boost = slam ? 1.46 : 0.83;
          p.cool = 0;
          p.burst = 0;
          p.hasDived = false;
          if (slam) p.shield = true;
          burst(s, slam ? "superbounce" : "bounce", p.x, p.z, p.id);
        } else if (Math.abs(p.x - pad.x) < 1.6 && Math.abs(p.z - pad.z) < 1.2)
          p.boost = 0.58;
      }
    }
    if (p.y >= 0) p.best = Math.max(p.best, p.z);
    if (p.y < (map.id === 10 ? -1.85 : -5)) {
      if (map.id === 13) p.lastBounce = -1;
      p.falls++;
      if (stocked(map.id)) p.lives--;
      if (p.hitBy >= 0 && t - p.hitAt <= 3) {
        s.players[p.hitBy].kos++;
        burst(s, "ko", p.x, p.z, p.hitBy, p.id);
      }
      p.hitBy = -1;
      p.heat = p.recover = 0;
      if (map.id === 2 || map.id === 4 || (stocked(map.id) && p.lives <= 0)) {
        p.out = t;
        continue;
      }
      let f = map.floors[p.cp];
      if (map.id === 9) f = map.floors[(p.falls + p.id) % 3];
      if (map.id === 10) {
        const wave = lavaPhase(s).wave;
        const safe = map.floors.filter((_, i) => islandSafe(s.seed, i, wave));
        f = safe[(p.id + p.falls) % safe.length];
      }
      Object.assign(p, {
        x: floorX(f, t),
        z: map.race ? f.z - f.d / 2 + 2 : floorZ(f, t),
        support: map.floors.indexOf(f),
        hasDived: false,
        dive: 0,
        rollX: 0,
        rollZ: 0,
        spinX: 0,
        spinZ: 0,
        y: 1.4,
        vx: 0,
        vy: 0,
        vz: 0,
        safe: map.id === 9 ? 1.9 : 1.1,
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
  carryPose(s);
  // Soft player contacts. Dashing pushes rivals while ordinary contact separates them gently.
  for (let a of s.players)
    for (let b of s.players) {
      if (
        a.id >= b.id ||
        a.heldBy >= 0 ||
        b.heldBy >= 0 ||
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
        attack(s, a, b, dx, dz, combat(map.id) ? 21 : 13);
      } else if (b.burst && !a.burst && !a.safe) {
        attack(s, b, a, -dx, -dz, combat(map.id) ? 21 : 13);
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
  const survival = map.id === 2 || map.id === 4 || stocked(map.id);
  s.over =
    t >= s.limit ||
    (map.race && humans.length > 0 && humans.every((p) => p.finish || p.out)) ||
    (survival && s.players.filter((p) => !p.out).length <= 1);
}

export function makeTour(first, seed, size, length) {
  const rand = random(seed + 11),
    route = [first];
  const choose = (choices) => {
    const remaining = choices.filter((i) => !route.includes(i));
    route.push(remaining[Math.floor(rand() * remaining.length)]);
  };
  if (length === 5) {
    choose([0, 1, 7, 13]);
    choose([8, 10]);
    choose([3, 6]);
    choose([5, 9]);
  } else {
    choose([3, 6, 9]);
    choose([5, 8, 10]);
  }
  return {
    route,
    round: 0,
    cut: [],
    points: Array(size).fill(0),
    order: [],
    history: [],
    pause: 0,
    finished: false,
  };
}
function nextRound(game) {
  const { state: s } = game,
    tour = s.tour;
  tour.round++;
  const players = s.players.map(({ skin, name, trail, hat }) => ({
    skin,
    name,
    trail,
    hat,
  }));
  const next = newMatch(
    tour.route[tour.round],
    s.seed,
    players,
    players.length,
    s.settings,
  );
  next.state.tour = tour;
  next.state.players.forEach((p, i) => {
    p.bot = s.players[i].bot;
    if (tour.cut.includes(i)) {
      p.out = 0.001;
      p.lives = 0;
      p.cut = true;
    }
  });
  Object.assign(s, next.state);
  game.map = next.map;
}
function scoreRound(game) {
  const s = game.state,
    tour = s.tour;
  const round = ranking(game.map, s).filter((p) => !p.cut);
  const final = tour.round === tour.route.length - 1;
  const knockout = tour.route.length === 3;
  const gain = Array(s.players.length).fill(0);
  round.forEach((p, i) => {
    gain[p.id] =
      (game.map.race && !p.finish ? 0 : [12, 9, 7, 5, 4, 3, 2, 1][i]) *
      (final ? 2 : 1);
    tour.points[p.id] += gain[p.id];
  });
  tour.history.push({
    stage: s.stage,
    time: s.t,
    gain,
    results: s.players.map((p) => ({
      finish: p.finish,
      score: p.score,
      kos: p.kos,
      tags: p.tags,
      throws: p.throws,
      out: p.out,
      cut: !!p.cut,
      place: round.indexOf(p) + 1,
    })),
  });
  const sorted = round.map((p) => p.id);
  if (!knockout) sorted.sort((a, b) => tour.points[b] - tour.points[a]);
  tour.order = [...sorted, ...tour.cut];
  if (final) {
    tour.finished = true;
    return;
  }
  if (knockout) {
    const keep = Math.max(
      2,
      Math.ceil(round.length * (tour.round === 0 ? 0.75 : 0.6)),
    );
    tour.cut = [...sorted.slice(keep), ...tour.cut];
  }
  s.over = false;
  tour.pause = 5;
}
export function step(game, inputs) {
  const s = game.state;
  if (s.over) return;
  const tour = s.tour;
  if (tour?.pause > 0) {
    tour.pause = Math.max(0, tour.pause - DT);
    if (!tour.pause) nextRound(game);
    return;
  }
  simulate(game, inputs);
  // Bound the work in each server tick, even when nobody can act.
  // An active human in either viewport or on any socket always gets real time.
  if (
    !s.over &&
    !game.map.race &&
    s.players.some((p) => !p.bot) &&
    s.players.every((p) => p.bot || p.out)
  ) {
    const speed = game.map.id === 2 && !tour ? 32 : 8;
    for (let i = 1; i < speed && !s.over; i++) simulate(game, []);
  }
  if (tour && s.over) scoreRound(game);
}
