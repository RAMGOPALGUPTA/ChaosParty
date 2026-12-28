// Shared by the server and renderer. No frame-rate dependent scenery moves a collider.
export const combat = (id) => [5, 6, 8, 9, 10].includes(id);
export const stocked = (id) => [5, 8, 10].includes(id);
export const theme = [
  "sky",
  "magma",
  "tiles",
  "spark",
  "cycle",
  "pier",
  "neon",
  "ice",
  "fuse",
  "convoy",
  "caldera",
  "canyon",
  "midnight",
  "candy",
];
export const newModes = [
  {
    name: "Fuse Factory",
    type: "Bomb tag",
    time: 115,
    color: "#fb3557",
    hint: "Tag someone before the fuse runs out. Most lives wins at the buzzer.",
  },
  {
    name: "Convoy Clash",
    type: "Brawl",
    time: 120,
    color: "#5847ff",
    hint: "Knock rivals off speeding trucks. Dodge striped gates. Most KOs wins!",
  },
  {
    name: "Lava Lock",
    type: "Survival",
    time: 95,
    color: "#e7441a",
    hint: "Reach a mint island before the lava rises. Hold your ground!",
  },
];
export function arenaFloors(id, floor) {
  if (id === 8) {
    floor(0, 0, 24, 24, "factory");
  } else if (id === 9) {
    for (const x of [0, -8.6, 8.6]) floor(x, 0, 6.8, 19, "truck");
  } else if (id === 10) {
    for (let i = 0; i < 25; i++) {
      const k = (i + 12) % 25;
      floor(
        ((k % 5) - 2) * 4.75,
        (2 - Math.floor(k / 5)) * 4.75,
        4.35,
        4.35,
        "vent",
      );
    }
  }
}
export const floorZ = (f, t) =>
  f.z +
  (f.kind === "truck"
    ? Math.sin(Math.max(t, 0) * 0.95 + f.x * 0.27) * 2.35
    : 0);
export function lavaPhase(s) {
  const pace = [8, 7, 6][s.settings.difficulty];
  const t = Math.max(s.t, 0),
    wave = Math.floor(t / pace),
    elapsed = t - wave * pace;
  const left = pace - elapsed;
  return {
    wave,
    left,
    warning: left <= 4.8,
    hot: left <= 2,
    depth: Math.max(0, Math.min(1, (2 - left) / 0.28, left / 0.45)),
  };
}
export function islandSafe(seed, index, wave) {
  // Coprime step traverses all 25 cells. Later waves leave fewer refuges.
  const k = (index * 7 + wave * 11 + seed) % 25;
  return k < Math.max(5, 12 - wave);
}
export function gateAt(s) {
  const interval = [6, 5, 4.3][s.settings.difficulty],
    t = Math.max(s.t, 0);
  const i = Math.floor(t / interval);
  return { lane: (i * 2 + s.seed) % 3, z: 31 - (t % interval) * 13 };
}
export const powerNames = ["Shield", "Power fists", "Dash boost"];
export function arenaState(id, seed) {
  const spots =
    id === 9
      ? [
          [0, 0],
          [-8.6, 0],
          [8.6, 0],
        ]
      : id === 5
        ? [
            [0, 0],
            [-6, -6],
            [6, 6],
          ]
        : id === 8
          ? [
              [-7, 0],
              [7, 0],
              [0, 0],
            ]
          : [];
  return {
    seed,
    stage: id,
    hazards: [],
    vfx: [],
    serial: 0,
    boxes: spots.map(([x, z], i) => ({
      x,
      z,
      ready: 2 + i * 1.5,
      kind: (i + seed) % 3,
    })),
    fuse: null,
    director: {
      next: 7,
      expires: 0,
      round: 0,
      choice: -1,
      losses: 0,
      reason: "",
    },
  };
}
export function burst(s, kind, x, z, actor = -1, target = -1, y = 0.85) {
  const v = { n: ++s.serial, t: s.t, kind, x, z, y, actor, target };
  s.vfx.push(v);
  if (s.vfx.length > 10) s.vfx.shift();
}
export function transfer(s, a, b) {
  const f = s.fuse;
  if (
    !f ||
    f.owner !== a.id ||
    s.t < f.lock ||
    b.out ||
    b.safe > 0.6 ||
    b.y < 0
  )
    return;
  f.owner = b.id;
  f.last = a.id;
  f.lock = s.t + 1.18;
  a.tags++;
  a.boost = 0.58;
  burst(s, "tag", b.x, b.z, a.id, b.id);
}
// Fuse time never resets on transfer. A short tag-back lock gives a chasing player a chance to escape.
export function tickFuse(s, hit) {
  let f = s.fuse;
  const live = s.players.filter((p) => !p.out);
  if (live.length < 2) return;
  if (!f || s.players[f.owner].out) {
    const owner = live[(s.seed + s.serial) % live.length].id;
    s.fuse = f = {
      owner,
      last: -1,
      lock: s.t + 0.6,
      end: s.t + Math.max(4.3, 8 - s.t * 0.036),
      turn: (f?.turn || 0) + 1,
    };
  }
  const p = s.players[f.owner];
  if (s.t >= f.end) {
    burst(s, "blast", p.x, p.z, f.last, p.id);
    p.lives--;
    if (f.last >= 0) s.players[f.last].kos++;
    p.safe = 0;
    p.shield = false;
    hit(p, Math.sin(p.dir), Math.cos(p.dir), 9);
    p.vy = 10;
    if (p.lives <= 0) p.out = s.t;
    for (const q of live)
      if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 4.5)
        hit(q, q.x - p.x, q.z - p.z, 18);
    const next = live.filter((q) => q !== p);
    f.owner = next[(s.seed + f.turn * 7) % next.length].id;
    f.last = -1;
    f.turn++;
    f.lock = s.t + 0.9;
    f.end = s.t + Math.max(4.3, 8 - s.t * 0.036);
  } else if (s.t >= f.lock && p.y >= 0) {
    for (const q of live)
      if (
        q !== p &&
        Math.abs(q.y - p.y) < 1.5 &&
        Math.hypot(q.x - p.x, q.z - p.z) < 1.66
      ) {
        transfer(s, p, q);
        if (f.owner !== p.id) break;
      }
  }
}
export function tickDirector(map, s, hit) {
  if (!map.settings.chaos) return;
  const d = s.director,
    t = s.t,
    active = s.players.filter((p) => !p.out && !p.finish);
  if (t >= d.next - 2 && d.choice < 0) {
    const falls = s.players.reduce((n, p) => n + p.falls, 0);
    const spread = map.race
      ? Math.max(...active.map((p) => p.best)) -
        Math.min(...active.map((p) => p.best))
      : 0;
    const crowded = active.some(
      (a) =>
        active.filter((b) => Math.hypot(b.x - a.x, b.z - a.z) < 4.8).length >=
        4,
    );
    const underPressure = falls - d.losses >= Math.ceil(active.length * 0.65);
    d.losses = falls;
    let pick = underPressure
      ? 0
      : spread > 33
        ? 2
        : crowded && combat(map.id)
          ? 4
          : !map.race && !map.rally && active.length > 2 && d.round % 2 === 0
            ? 5
            : s.order[d.round % 4];
    if (pick === d.previous)
      pick =
        s.order[(d.round + 1) % 4] === pick
          ? (pick + 1) % 4
          : s.order[(d.round + 1) % 4];
    d.choice = pick;
    d.reason = [
      "Air rescue",
      "Speed burst",
      "Dash recharge",
      "Jump boost",
      "Crowded arena",
      "Incoming fire",
    ][pick];
  }
  if (t >= d.next) {
    s.chaos = d.choice;
    d.previous = d.choice;
    d.choice = -1;
    d.expires = t + 6;
    d.round++;
    d.next = t + (active.length < 4 ? 10 : 13);
    if (s.chaos === 5) {
      for (let j = 0; j < Math.min(5, active.length); j++) {
        const p = active[(s.seed + j + d.round) % active.length];
        s.hazards.push({
          x: p.x + 0.16 * p.vx,
          z: p.z + 0.16 * p.vz,
          due: t + 1.5 + j * 0.76,
        });
      }
    }
  }
  if (t >= d.expires) s.chaos = -1;
  for (const h of s.hazards)
    if (t >= h.due) {
      burst(s, "blast", h.x, h.z);
      for (const p of active)
        if (p.y < 1.3 && Math.hypot(p.x - h.x, p.z - h.z) < 2.75)
          hit(p, p.x - h.x, p.z - h.z, 19);
    }
  if (s.hazards.length) s.hazards = s.hazards.filter((h) => h.due > t);
}
export function botArena(p, map, s) {
  const t = s.t,
    dist = (q) => Math.hypot(q.x - p.x, q.z - p.z);
  const foes = s.players.filter((q) => q !== p && !q.out && q.y >= 0);
  const boss = p.id % 3 === 1;
  const priorityDistance = (q) =>
    dist(q) -
    (boss ? 0.32 * q.kos : 0) +
    (map.id === 9 && q.support !== p.support ? 6 : 0);
  let target = foes.sort(
    (a, b) => priorityDistance(a) - priorityDistance(b),
  )[0];
  let x = target ? target.x - p.x : 0,
    z = target ? target.z - p.z : 0,
    jump = false,
    dash = false,
    punch = false,
    grab = false;
  if (p.carry >= 0) {
    const offset = p.x - (map.id === 9 ? map.floors[p.support].x : 0);
    const side = Math.sign(offset) || 1;
    const toss = p.grip < 0.65;
    // Wait at the rim and aim on release. Walking off first drops the other pilot.
    const nearEdge =
      Math.abs(offset) > (map.id === 9 ? 1.45 : 6) || map.id === 10;
    return {
      x: nearEdge && !toss ? 0 : side,
      z: map.id === 9 || (nearEdge && !toss) ? 0 : Math.sign(p.z),
      grab: toss,
    };
  }
  const d = Math.hypot(x, z);
  const avoid = s.hazards.find((h) => dist(h) < 3.3 && h.due - t < 1);
  let priority = false;
  if (map.id === 8 && s.fuse) {
    if (s.fuse.owner !== p.id) {
      const bomb = s.players[s.fuse.owner];
      const a =
        Math.atan2(p.x - bomb.x, p.z - bomb.z) + Math.sin(t + p.id) * 0.63;
      x = Math.sin(a) * 5 - p.x * 0.35;
      z = Math.cos(a) * 5 - p.z * 0.35;
      dash = dist(bomb) < 3 && Math.max(Math.abs(p.x), Math.abs(p.z)) < 6;
      priority = true;
    } else {
      if (target) {
        x += target.vx * 0.13;
        z += target.vz * 0.13;
      }
      dash = d > 2.6 && d < 6;
    }
  }
  if (map.id === 10) {
    const f = lavaPhase(s);
    if (f.warning) {
      const safe = map.floors
        .filter((q, i) => islandSafe(s.seed, i, f.wave))
        .sort((a, b) => dist(a) - dist(b))[0];
      if (dist(safe) > 1.45 || f.left < 2.6) {
        x = safe.x - p.x;
        z = safe.z - p.z;
        priority = true;
      }
    }
    jump =
      Math.hypot(x, z) > 1.8 &&
      Math.max(
        Math.abs(p.x - map.floors[p.support].x),
        Math.abs(p.z - map.floors[p.support].z),
      ) > 1.32;
  }
  if (map.id === 9) {
    const f = map.floors[p.support],
      gate = gateAt(s);
    if (p.ground) p.crossing = null;
    if (p.crossing != null && !p.stun) {
      return {
        x: Math.sign(p.crossing - p.x),
        z: Math.max(-0.48, Math.min(0.48, -p.z * 0.18)),
      };
    }
    if (gate.lane === p.support && gate.z - p.z > 0 && gate.z - p.z < 3.9)
      jump = true;
    if (Math.abs(p.z - floorZ(f, t)) > 6) {
      z = floorZ(f, t) - p.z;
      priority = true;
    }
    if (Math.abs(p.x - f.x) > 2.15) {
      if (
        p.ground &&
        !priority &&
        Math.abs(x) > 3 &&
        x * (p.x - f.x) > 0 &&
        Math.abs(p.x) < 9.5
      ) {
        p.crossing = f.x + Math.sign(x) * 8.6;
        return { jump: true, x: Math.sign(x) };
      } else {
        x = f.x - p.x;
        priority = true;
      }
    }
  } else if (
    Math.max(Math.abs(p.x), Math.abs(p.z)) > (map.id === 5 ? 7 : 9.4)
  ) {
    x = -p.x;
    z = -p.z;
    priority = true;
  }
  if (!priority && p.id % 3 === 0 && !p.power && !p.shield) {
    const crate = s.boxes.find((a) => a.ready <= t && dist(a) < 6);
    if (crate && d > 3) {
      x = crate.x - p.x;
      z = crate.z - p.z;
    }
  }
  if (avoid) {
    jump = true;
    x = p.x - avoid.x;
    z = p.z - avoid.z;
    priority = true;
  }
  if (!priority && target && !target.safe && Math.sin(t * 4 + p.id) < p.skill) {
    if (d < 2.05 && !p.reach && (boss || p.punch > 0)) grab = true;
    else if (d < 2.85 && !p.punch) punch = true;
    else if (
      map.id === 5 &&
      d > 3.1 &&
      d < 5 &&
      Math.hypot(p.x, p.z) < 6 &&
      Math.sin(t * 3 + p.id) > 0.76
    )
      dash = true;
  }
  const k = Math.min(1, p.skill + 0.07) / Math.max(Math.hypot(x, z), 1);
  return { x: x * k, z: z * k, jump, dash, punch, grab };
}
