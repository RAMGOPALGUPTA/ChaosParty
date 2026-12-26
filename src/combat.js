import { burst, transfer } from "./arenas.js";
const norm = Math.hypot;
export function strike(p, x, z, force = 13) {
  if (p.safe || p.out || p.heldBy >= 0) return false;
  if (p.shield) {
    p.shield = false;
    p.safe = 1.1;
    return false;
  }
  const k = force / Math.max(norm(x, z), 0.1);
  p.vx = x * k;
  p.vz = z * k;
  p.vy = force > 22 ? 8 : 6;
  p.stun = force > 18 ? 0.34 : force < 12 ? 0.2 : 0.27;
  p.safe = 0.88;
  p.ground = false;
  p.burst = p.dive = p.grace = 0;
  p.spinX = p.vz * 0.59;
  p.spinZ = -p.vx * 0.59;
  p.impact++;
  return true;
}
export function attack(s, a, b, x, z, force, kind = "smack") {
  transfer(s, a, b);
  // A fresh pilot can take a hit. Follow-ups before heat decays launch them farther.
  const scale =
    [5, 6, 9, 10].includes(s.stage) && kind !== "throw"
      ? 0.48 + b.heat * 0.008
      : 1;
  if (!strike(b, x, z, force * scale * (s.chaos === 4 || a.power ? 1.27 : 1)))
    return;
  if ([5, 6, 9, 10].includes(s.stage)) {
    b.heat = Math.min(100, b.heat + 36);
    b.impactTime = s.t;
  }
  b.hitBy = a.id;
  b.hitAt = s.t;
  a.hits++;
  burst(s, kind, b.x, b.z, a.id, b.id, b.y + 1);
}
function release(s, p, arm = false) {
  const q = s.players[p.carry];
  p.carry = -1;
  p.reach = 2;
  p.grip = 0;
  if (!q) return;
  q.heldBy = -1;
  q.grace = 0;
  q.buffer = 0;
  if (arm && !q.out) {
    q.vx = q.vz = 0;
    q.safe = 0;
    attack(s, p, q, Math.sin(p.dir), Math.cos(p.dir), 24, "throw");
    p.throws++;
    p.pulse = 0.22;
  } else {
    q.safe = 0.65;
    q.vy = 5;
    q.vx = -5 * Math.sin(p.dir);
    q.vz = -5 * Math.cos(p.dir);
    burst(s, "escape", q.x, q.z, q.id, p.id);
  }
}
export function grapple(s, p, input) {
  if (p.heldBy >= 0) {
    const a = s.players[p.heldBy];
    if (a.carry !== p.id) {
      p.heldBy = -1;
      return false;
    }
    if (a.grip < 1.49 && input.jump) p.escape++;
    if (p.escape >= 2 || a.stun || a.out || p.out) release(s, a);
    return true;
  }
  if (p.carry >= 0) {
    if (p.stun || p.y < -0.1 || p.out) release(s, p);
    else if (((input.grab || input.punch) && p.grip < 1.4) || !p.grip)
      release(s, p, true);
    return true;
  }
  if (input.grab && !p.stun && !p.reach && p.y >= 0) {
    let nearest,
      best = 2.36;
    for (const q of s.players) {
      if (
        q === p ||
        q.out ||
        q.safe ||
        q.heldBy >= 0 ||
        q.carry >= 0 ||
        q.y < 0 ||
        Math.abs(q.y - p.y) > 1.28
      )
        continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = norm(dx, dz);
      const weight = d - 0.25 * (dx * Math.sin(p.dir) + dz * Math.cos(p.dir));
      if (d <= 2.36 && weight < best) {
        best = weight;
        nearest = q;
      }
    }
    p.reach = 0.46;
    p.swing = 0.18;
    if (nearest) {
      const q = nearest;
      p.carry = q.id;
      p.grip = 1.5;
      q.heldBy = p.id;
      q.escape = 0;
      q.burst = q.dive = 0;
      q.ground = false;
      q.vx = q.vz = q.vy = 0;
      p.dir = Math.atan2(q.x - p.x, q.z - p.z);
      burst(s, "grab", p.x, p.z, p.id, q.id);
    }
    return true;
  }
  if (input.punch && !p.stun && !p.punch && p.y >= 0) {
    p.punch = 1.85;
    p.pulse = 0.26;
    for (const q of s.players) {
      if (
        q === p ||
        q.out ||
        q.safe ||
        q.heldBy >= 0 ||
        q.y < 0 ||
        Math.abs(p.y - q.y) > 1.4
      )
        continue;
      const dx = q.x - p.x,
        dz = q.z - p.z;
      if (norm(dx, dz) < 3.1) attack(s, p, q, dx, dz, 19.5);
    }
  }
  return false;
}
export function carryPose(s) {
  for (const p of s.players)
    if (p.carry >= 0) {
      const q = s.players[p.carry];
      if (p.stun || p.out || p.y < -0.1 || q.out || q.heldBy !== p.id) {
        release(s, p);
        continue;
      }
      q.x = p.x + Math.sin(p.dir) * 0.64;
      q.z = p.z + Math.cos(p.dir) * 0.64;
      q.y = p.y + 1.76;
      q.vx = q.vz = q.vy = 0;
    }
}
// Angular momentum is integrated in the shared simulation. The render rig
// follows these body angles with spring-mounted shoulders, hips and neck.
export function tumble(p, dt) {
  for (const [key, velocity] of [
    ["rollX", "spinX"],
    ["rollZ", "spinZ"],
  ]) {
    const free = p.stun > 0 && !p.ground;
    if (free) p[velocity] *= 0.982;
    else {
      p[key] = Math.atan2(Math.sin(p[key]), Math.cos(p[key]));
      p[velocity] += (-p[key] * 220 - 26 * p[velocity]) * dt;
    }
    p[key] += p[velocity] * dt;
    if (p.ground && Math.abs(p[key]) > 1.22) {
      p[key] = Math.sign(p[key]) * 1.22;
      p[velocity] = -p[velocity] * 0.32;
    }
  }
}
