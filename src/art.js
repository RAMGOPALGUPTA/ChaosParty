import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const skins = [
  ["#ff6416", "#ffad23", "#03d4ee", "fox"],
  ["#ff62a2", "#ffd4ed", "#b23cfa", "bun"],
  ["#744cff", "#b097ff", "#ffca14", "bot"],
  ["#0bc796", "#baff4b", "#ff6950", "dino"],
  ["#202947", "#47599c", "#ff335d", "bear"],
  ["#4dcaff", "#abdfff", "#5160ea", "cat"],
];
const ink = "#1b1a49",
  ivory = "#fff9ee",
  blue = "#314288",
  dark = "#10132e";
const geos = new Map(),
  mats = new Map();
function cached(cache, key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}
export function group(root, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  root.add(g);
  g.position.set(x, y, z);
  return g;
}
export function mat(c) {
  if (c?.isMaterial) return c;
  return cached(
    mats,
    c,
    () =>
      new T.MeshPhongMaterial({ color: c, shininess: 39, specular: 0x29233f }),
  );
}
function mesh(g, geo, c, x, y, z) {
  const o = new T.Mesh(geo, mat(c));
  g.add(o);
  o.position.set(x, y, z);
  return o;
}
export function orb(g, c, x, y, z, w, h = w, d = w, lo = false) {
  const geo = cached(
    geos,
    "sphere" + lo,
    () => new T.SphereGeometry(1, lo ? 9 : 26, lo ? 6 : 17),
  );
  const o = mesh(g, geo, c, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
export function box(g, c, x, y, z, w, h, d, r = 0, steps = 2) {
  return mesh(
    g,
    cached(geos, ["b", w, h, d, r, steps].join(), () =>
      r
        ? new RoundedBoxGeometry(w, h, d, steps, r)
        : new T.BoxGeometry(w, h, d),
    ),
    c,
    x,
    y,
    z,
  );
}
export function cyl(g, c, x, y, z, r, h, n = 48, r2 = r) {
  return mesh(
    g,
    cached(
      geos,
      ["c", r, h, n, r2].join(),
      () => new T.CylinderGeometry(r, r2, h, n),
    ),
    c,
    x,
    y,
    z,
  );
}
export function hoop(g, c, x, y, z, r, t) {
  const o = mesh(
    g,
    cached(
      geos,
      "t" + r + "," + t,
      () => new T.TorusGeometry(r, t, r < 1 ? 6 : 9, r < 1 ? 25 : 64),
    ),
    c,
    x,
    y,
    z,
  );
  o.rotation.x = Math.PI / 2;
  return o;
}
export function shape(g, c, x, y, z, pts, depth = 0.05, bevel = 0.012) {
  const geo = cached(geos, [pts, depth, bevel].join(), () => {
    const path = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)));
    path.closePath();
    return new T.ExtrudeGeometry(path, {
      depth,
      bevelEnabled: !!bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
    });
  });
  return mesh(g, geo, c, x, y, z);
}
const star = Array.from({ length: 10 }, (_, i) => {
  let a = (i * Math.PI) / 5,
    k = i % 2 ? 0.49 : 1;
  return [Math.sin(a) * k, Math.cos(a) * k];
});
export function medal(g, c, x, y, z, r) {
  let o = shape(g, c, x, y, z, star, 0.27, 0.07);
  o.scale.setScalar(r);
  return o;
}
const bolt = [
  [-0.08, 0.15],
  [0.096, 0.15],
  [0.008, 0.023],
  [0.11, 0.023],
  [-0.087, -0.17],
  [-0.024, -0.025],
  [-0.127, -0.025],
];
export function shadow(g, x, y, z, r, depth = 0.63) {
  const m = cached(mats, "shadow", () => {
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const ctx = el.getContext("2d"),
      gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(22,12,74,0.65)");
    gr.addColorStop(0.52, "rgba(31,14,84,0.36)");
    gr.addColorStop(1, "rgba(48,42,117,0)");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 128, 128);
    return new T.MeshBasicMaterial({
      map: new T.CanvasTexture(el),
      depthWrite: false,
      transparent: true,
    });
  });
  const o = mesh(
    g,
    cached(geos, "shade", () => new T.PlaneGeometry(2, 2)),
    m,
    x,
    y,
    z,
  );
  o.scale.set(r, r * depth, 1);
  o.rotation.x = -Math.PI / 2;
  return o;
}
// Combine rigid details into a single vertex-colored draw per limb.
const batchMat = new T.MeshPhongMaterial({
  vertexColors: true,
  shininess: 36,
  specular: 0x242237,
});
export function bake(g) {
  const list = [],
    parts = [];
  for (let o of g.children)
    if (
      o.isMesh &&
      o.material.isMeshPhongMaterial &&
      !o.material.transparent &&
      o.material !== batchMat
    ) {
      const geo = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      o.updateMatrix();
      geo.applyMatrix4(o.matrix);
      const a = new Float32Array(geo.attributes.position.count * 3);
      for (let j = 0; j < a.length; j += 3) o.material.color.toArray(a, j);
      geo.setAttribute("color", new T.BufferAttribute(a, 3));
      geo.deleteAttribute("uv");
      parts.push(geo);
      list.push(o);
    }
  if (!parts.length) return;
  const geo = mergeGeometries(parts);
  const o = mesh(g, geo, batchMat, 0, 0, 0);
  o.userData.own = true;
  g.remove(...list);
  parts.forEach((part) => part.dispose());
}
export function discard(g) {
  g.traverse((o) => {
    if (o.userData.own) o.geometry.dispose();
  });
  g.removeFromParent();
}
const bright = (c) =>
  cached(mats, "light" + c, () => new T.MeshBasicMaterial({ color: c }));
function ear(g, a, b, side, kind, low) {
  const s = side;
  if (kind === "bot") {
    cyl(g, ink, s * 0.61, 0.71, 0, 0.045, 0.56);
    orb(g, b, s * 0.61, 1, 0, 0.15, 0.15, 0.15, low);
  } else if (kind === "bun" || kind === "bear") {
    const h = kind === "bun" ? 0.57 : 0.31;
    const e = group(g, s * 0.6, 0.65, 0);
    e.rotation.z = -s * 0.22;
    orb(e, a, 0, h * 0.32, 0, 0.247, h, 0.19, low);
    orb(e, b, 0, h * 0.32, 0.098, 0.16, h * 0.76, 0.13, low);
    bake(e);
  } else if (kind === "dino") {
    for (let i = 0; i < (s > 0 ? 2 : 1); i++)
      orb(g, b, i ? 0 : s * 0.42, 0.64, 0, 0.15, 0.25, 0.21, low);
  } else {
    // Soft triangular ears with a contrasting recessed insert.
    const e = group(g, s * 0.609, 0.57, 0);
    e.rotation.z = -s * 0.32;
    const pts = [
      [-0.29, -0.12],
      [0.29, -0.12],
      [0.045, 0.386],
      [0, 0.422],
      [-0.045, 0.386],
    ];
    shape(e, a, 0, 0, -0.15, pts, 0.27, 0.088);
    shape(
      e,
      kind === "fox" ? "#702336" : ink,
      0,
      0.04,
      0.19,
      pts,
      0.03,
      0.04,
    ).scale.set(0.68, 0.69, 1);
    shape(
      e,
      kind === "fox" ? "#ff987b" : "#ffbbee",
      0,
      -0.026,
      0.235,
      pts,
      0.025,
      0.03,
    ).scale.set(0.48, 0.5, 1);
    bake(e);
  }
}
export function chibi(root, index, low = false, hat = 0) {
  const [a, b, accent, kind] = skins[index],
    g = group(root),
    torso = group(g),
    head = group(torso, 0, 1.93, 0);
  const feet = [],
    arms = [],
    eyes = [];
  const oo = (parent, c, x, y, z, w, h = w, d = w) =>
    orb(parent, c, x, y, z, w, h, d, low);
  const bb = (parent, c, x, y, z, w, h, d, r) =>
    box(parent, c, x, y, z, w, h, d, r, low ? 1 : 4);
  // Pilot suit, pack and scarf
  oo(torso, a, 0, 0.855, 0, 0.53, 0.59, 0.465);
  oo(torso, ivory, 0, 0.86, 0.205, 0.44, 0.495, 0.317);
  bb(torso, ink, 0, 0.88, -0.429, 0.73, 0.72, 0.31, 0.145);
  bb(torso, accent, 0, 0.9, -0.53, 0.59, 0.54, 0.215, 0.105);
  bb(torso, ink, 0, 0.88, -0.65, 0.35, 0.29, 0.066, 0.03);
  shape(torso, "#fff249", 0, 0.88, -0.69, bolt, 0.018).rotation.y = Math.PI;
  oo(torso, ink, 0, 1.135, 0, 0.585, 0.175, 0.525);
  oo(torso, accent, 0, 1.2, 0, 0.619, 0.185, 0.568);
  oo(torso, accent, 0, 1.11, 0.36, 0.44, 0.145, 0.204).rotation.z = -0.16;
  oo(torso, ink, 0, 0.816, 0.513, 0.197, 0.197, 0.055);
  shape(torso, "#ffcd14", 0, 0.825, 0.569, bolt, 0.016);
  const tails = group(torso, 0, 0.68, -0.39);
  if (kind === "fox" || kind === "cat") {
    oo(tails, a, 0.55, 0.04, -0.285, 0.59, 0.25, 0.24).rotation.z = 0.48;
    oo(tails, ivory, 0.985, 0.3, -0.29, 0.326, 0.22, 0.195).rotation.z = 0.73;
    oo(tails, ivory, 1.124, 0.45, -0.29, 0.219, 0.139, 0.14).rotation.z = 0.96;
  } else oo(tails, b, 0, -0.12, -0.28, 0.247);
  // Squishy helmet with a glossy inset face.
  bb(head, a, 0, 0, 0, 1.92, 1.5, 1.52, 0.611);
  bb(head, ivory, 0, -0.067, 0.215, 1.832, 1.265, 1.139, 0.55);
  bb(head, "#392040", 0, -0.061, 0.417, 1.673, 1.106, 0.925, 0.474);
  bb(head, "#09132f", 0, -0.05, 0.46, 1.61, 1.04, 0.976, 0.466);
  if (!low) {
    oo(head, "#283759", -0.43, 0.314, 0.904, 0.201, 0.035, 0.021).rotation.z =
      0.23;
    oo(head, "#42557a", -0.136, 0.337, 0.911, 0.051, 0.021, 0.014);
  }
  for (let s of [-1, 1]) {
    ear(head, a, b, s, kind, low);
    const eye = group(head, 0.322 * s, -0.024, 0.932);
    oo(eye, bright("#44faff"), 0, 0, 0, 0.085, 0.186, 0.049);
    if (!low)
      oo(eye, bright("#d9ffff"), -0.014, 0.058, 0.032, 0.056, 0.099, 0.018);
    eyes.push(eye);
    oo(head, bright("#ff718b"), s * 0.482, -0.176, 0.908, 0.085, 0.033, 0.021);
    for (let [c, x, r, d] of [
      [ink, 0.925, 0.31, 0.156],
      [b, 1.003, 0.254, 0.115],
      [ivory, 1.066, 0.166, 0.065],
    ]) {
      cyl(head, c, s * x, 0, -0.022, r, d, low ? 14 : 50).rotation.z =
        Math.PI / 2;
    }
    const foot = group(g, s * 0.293, 0.51, 0);
    feet.push(foot);
    oo(foot, ink, 0, -0.14, 0, 0.183, 0.235, 0.19);
    bb(foot, ink, 0, -0.423, 0.075, 0.461, 0.171, 0.648, 0.082);
    bb(foot, ivory, 0, -0.36, 0.093, 0.485, 0.151, 0.669, 0.074);
    bb(foot, a, 0, -0.261, 0.081, 0.48, 0.281, 0.639, 0.131);
    bb(foot, b, 0, -0.181, 0.106, 0.414, 0.078, 0.49, 0.039);
    if (!low) bb(foot, ivory, 0, -0.245, 0.383, 0.263, 0.078, 0.076, 0.037);
    const arm = group(torso, s * 0.474, 1.04, 0);
    arms.push(arm);
    oo(arm, a, 0, -0.164, 0, 0.176, 0.251, 0.173);
    cyl(arm, ink, 0, -0.296, 0, 0.183, 0.171, 18);
    cyl(arm, accent, 0, -0.333, 0, 0.19, 0.079, 18);
    oo(arm, ink, 0, -0.501, 0.032, 0.211, 0.219, 0.228);
    oo(arm, blue, -s * 0.119, -0.446, 0.187, 0.091, 0.105, 0.09);
    bake(foot);
    bake(arm);
  }
  const smile = mesh(
    head,
    cached(geos, "smile", () => new T.TorusGeometry(0.081, 0.017, 6, 16, 2.46)),
    bright("#69ffff"),
    0,
    -0.129,
    0.946,
  );
  smile.rotation.z = 3.481;
  if (hat === 1) {
    cyl(head, "#ffb500", 0, 0.818, 0.143, 0.413, 0.195, 24, 0.37);
    hoop(head, "#fff274", 0, 0.761, 0.143, 0.39, 0.038);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = 0.32 * Math.sin(a),
        z = 0.143 + 0.32 * Math.cos(a);
      cyl(head, "#ffca00", x, 0.968, z, 0.035, 0.238, 6, 0.15);
      oo(head, "#ff4a73", x, 1.103, z, 0.061);
    }
    oo(head, "#1cd8f3", 0, 0.84, 0.547, 0.09, 0.079, 0.036);
  } else if (hat === 2) {
    hoop(head, "#ffcc00", 0, 1.35, 0, 0.75, 0.066);
    hoop(head, "#fffe92", 0, 1.355, 0, 0.787, 0.034);
    medal(head, "#fff05c", 0.65, 1.35, 0.34, 0.132);
  } else if (hat === 3) {
    for (let side of [-1, 1]) {
      const fin = group(head, side * 0.96, 0, 0);
      fin.rotation.z = -side * 0.5;
      for (let j = 0; j < 3; j++)
        oo(
          fin,
          j === 1 ? "#ffe841" : "#fa2669",
          side * 0.15,
          0.38 - j * 0.19,
          -0.18,
          0.115,
          0.33 - j * 0.043,
          0.145,
        );
      bake(fin);
    }
  }
  bake(head);
  bake(torso);
  bake(tails);
  function pose(t, running = 0, air = false, hit = false, lobby = false) {
    const stride = Math.sin(t * 14) * running,
      breath = Math.sin(t * 2.8);
    torso.position.y = 0.028 * breath + 0.075 * Math.abs(stride);
    torso.rotation.x = hit ? -0.36 : running * -0.116;
    head.rotation.x = 0;
    head.rotation.z =
      (lobby ? 0.058 : 0.02) * Math.sin(t * 1.6) + stride * 0.05;
    head.rotation.y = lobby ? 0.1 * Math.sin(t * 1.4) : 0;
    tails.rotation.y = 0.26 * Math.sin(t * 4);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      eyes[i].scale.y = Math.abs((t % 3.55) - 2) < 0.066 ? 0.064 : 1;
      feet[i].rotation.x = air ? s * 0.57 : s * stride * 0.85;
      arms[i].rotation.z = s * (air ? 1.51 : 0.34 + 0.08 * breath);
      arms[i].rotation.x = -s * stride * 0.96 - 0.09;
      if (lobby && i === 0 && t % 9 > 7)
        arms[i].rotation.z -=
          (1.8 + 0.26 * Math.sin(t * 14)) *
          Math.min(1, ((t % 9) - 7) * 4, (9 - (t % 9)) * 4);
    }
  }
  // Joint angles retain momentum independently of the root capsule. Limit each
  // hinge to its natural range, then drive it back towards the running pose.
  const joints = [...arms, ...feet, head].map((node, i) => ({
    node,
    x: 0,
    v: 0,
    side: i % 2 ? 1 : -1,
  }));
  let impact = 0,
    stretch = 0,
    prevGround = true,
    lean = 0,
    yaw = Math.PI;
  const body = group(g, 0, 1, 0),
    pivot = group(body, 0, -1, 0);
  pivot.add(torso, ...feet);
  function animate(p, t, dt) {
    if (impact !== p.impact) {
      impact = p.impact;
      joints.forEach((j, i) => {
        j.v =
          (i === 4 ? 0.32 : 1) *
          (p.spinX * 1.5 + j.side * p.spinZ + 8 * j.side);
      });
    }
    const alive = p.heldBy < 0 && p.carry < 0 && !p.stun;
    if (!prevGround && p.ground) stretch = 0.26;
    prevGround = p.ground;
    stretch *= Math.exp(-dt * 13);
    const air = p.ground ? 0 : Math.min(0.12, Math.abs(p.vy) * 0.011);
    const sq = stretch - air;
    body.scale.set(1 + sq * 0.42, 1 - sq, 1 + sq * 0.42);
    body.position.y = 1 - sq;
    lean +=
      ((p.heldBy >= 0 ? 1.39 : p.dive > 0 ? 1.28 : p.burst ? 0.56 : 0) - lean) *
      Math.min(1, dt * 23);
    body.rotation.x = lean;
    body.rotation.z = p.heldBy >= 0 ? 0.2 * Math.sin(t * 25) : 0;
    const angle = Math.PI - p.dir;
    yaw +=
      Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw)) *
      Math.min(1, dt * 23);
    g.rotation.y = yaw;
    g.rotation.x = -p.rollX;
    g.rotation.z = p.rollZ;
    // Rotate around the centre of mass so thrown players cannot pivot through the floor.
    g.position.y = p.y + 0.592 * (1 - Math.cos(p.rollX) * Math.cos(p.rollZ));
    for (const j of joints) {
      for (let left = dt; left > 0; left -= 1 / 90) {
        const h = Math.min(left, 1 / 90);
        j.v +=
          (-j.x * (alive ? 135 : 45) -
            j.v * (alive ? 17 : 4) +
            Math.sin(j.x) * -8) *
          h;
        j.x += j.v * h;
        if (Math.abs(j.x) > 1.54) {
          j.x = Math.sign(j.x) * 1.54;
          j.v *= -0.33;
        }
      }
      j.node.rotation.x += (j.node === head ? 0.33 : 1) * j.x;
    }
    for (let i = 0; i < 2; i++) {
      const arm = arms[i];
      if (p.carry >= 0) {
        arm.rotation.x = -2.54;
        arm.rotation.z = i ? 0.26 : -0.26;
      } else if (p.pulse || p.swing) {
        arm.rotation.x = -1.78;
        arm.rotation.z = (i ? 1 : -1) * 0.86;
      } else if (p.dive) {
        arm.rotation.z = 0;
        arm.rotation.x = -2.86;
      } else if (p.heldBy >= 0) {
        arm.rotation.x = Math.sin(t * 25 + i * 3) * 1.1;
        feet[i].rotation.x = arm.rotation.x;
      }
      arm.scale.setScalar((p.pulse ? 1.44 : 1) * (p.power ? 1.27 : 1));
    }
    if (p.stun) {
      eyes[0].rotation.z = -0.8;
      eyes[1].rotation.z = 0.8;
    } else eyes[0].rotation.z = eyes[1].rotation.z = 0;
  }
  return { g, pose, head, animate };
}
export function plinth(root) {
  const g = group(root);
  cyl(g, ink, 0, -0.47, 0, 1.51, 0.17, 80, 1.38);
  hoop(g, "#5c2add", 0, -0.408, 0, 1.522, 0.118);
  cyl(g, "#451db0", 0, -0.295, 0, 1.66, 0.249, 80);
  hoop(g, "#00e6ff", 0, -0.331, 0, 1.66, 0.029);
  hoop(g, "#9060ff", 0, -0.191, 0, 1.596, 0.109);
  hoop(g, ivory, 0, -0.112, 0, 1.56, 0.086);
  cyl(g, "#74d9ff", 0, -0.06, 0, 1.49, 0.1, 80);
  cyl(g, "#b6edff", 0, -0.033, 0, 1.34, 0.066, 80);
  hoop(g, ivory, 0, -0.002, 0, 1.27, 0.018);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    box(
      g,
      i % 3 ? "#0397fc" : "#fff",
      Math.sin(a) * 1.4,
      -0.009,
      Math.cos(a) * 1.4,
      0.126,
      0.008,
      0.064,
      0.003,
    ).rotation.y = a;
  }
  for (let i = -3; i <= 3; i++) {
    let a = i * 0.42;
    const h = group(g, 1.654 * Math.sin(a), -0.267, 1.654 * Math.cos(a));
    h.rotation.y = a;
    medal(h, "#361799", 0, 0, 0, 0.16);
    medal(h, "#ffcd08", 0, 0, 0.064, 0.117);
  }
  bake(g);
  shadow(g, 0, 0.005, 0, 1.14, 0.81);
  for (let s of [-1, 1]) shadow(g, 0.29 * s, 0.012, 0.06, 0.43, 0.98);
  return g;
}
export function lighting(scene) {
  scene.add(new T.HemisphereLight(0xfff8ff, 0xc9bbff, 1.74));
  for (let [color, k, x, y, z] of [
    [0xfff5df, 2.02, -4, 7, 4],
    [0x9edfff, 1.23, 5, 3, 1],
    [0xffecff, 2.58, 2, 4, -4],
  ]) {
    const l = new T.DirectionalLight(color, k);
    l.position.set(x, y, z);
    scene.add(l);
  }
}
