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
  ["#281736", "#ca24cf", "#ee38dd", "dj"],
  ["#ffbb00", "#ffdb00", "#ff7514", "duck"],
  ["#137cbe", "#41a3f4", "#163784", "shark"],
  ["#fcf8ff", "#261c3c", "#ff3f19", "panda"],
  ["#eff6ff", "#ff7920", "#803b85", "astro"],
  ["#ff6c17", "#ffaf04", "#462144", "flame"],
  ["#ae47ff", "#6f27de", "#39e7ff", "pix"],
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
  const geo = cached(geos, "sphere" + lo, () =>
    lo === "medium"
      ? new T.SphereGeometry(1, 14, 10)
      : new T.SphereGeometry(1, lo ? 9 : 19, lo ? 6 : 13),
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
export function chibi(root, index, low = false, hat = 0, batch = true) {
  // On the CPU, reuse indexed shapes instead of expanding and repacking every limb.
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
    box(parent, c, x, y, z, w, h, d, r, low ? 1 : 3);
  const tails = group(torso, 0, 0.68, -0.39);
  if (index >= 6) {
    // Interchangeable articulated costumes. Preserve the legacy root and
    // joint anchors so every outfit has identical reach and collision size.
    const dj = index === 6,
      duck = index === 7,
      shark = index === 8,
      panda = index === 9,
      astro = index === 10,
      flame = index === 11,
      pix = index === 12;
    const navy = "#201839",
      ice = "#f9f4ff",
      neon = "#fc37f9",
      gold = "#ffb600",
      shell = "#fff0de";
    const eyeColor = dj ? "#46faff" : pix ? "#281447" : navy;
    const dot = (color, x, y, z, r, h = r, d = r) =>
      oo(head, color, x, y, z, r, h, d);
    const visor = (color, z, w, h, d) =>
      bb(head, color, 0, -0.02, z, w, h, d, Math.min(h, d) * 0.48);
    const jacket = dj ? "#271935" : panda ? ice : a;
    const gloves = panda || astro || flame ? navy : dj ? "#ae18d5" : b;
    const lower = duck || shark ? a : panda ? navy : astro ? ice : "#241d39";
    // Jacket, cuff, pockets, zipper and hood.
    oo(torso, jacket, 0, 1, 0, 0.565, 0.6, 0.488);
    oo(torso, lower, 0, 0.614, -0.01, 0.475, 0.305, 0.419);
    if (dj || flame || astro || pix) {
      bb(torso, jacket, 0, 0.964, 0, 1.02, 0.915, 0.92, 0.352);
      oo(torso, lower, 0, 0.63, 0, 0.553, 0.121, 0.48);
      oo(torso, b, 0, 0.68, 0, 0.56, 0.053, 0.486);
      bb(torso, accent, 0, 1.06, 0.469, 0.031, 0.64, 0.025, 0.012);
      for (const side of [-1, 1])
        bb(
          torso,
          lower,
          side * 0.266,
          0.816,
          0.401,
          0.267,
          0.068,
          0.091,
          0.03,
        ).rotation.z = side * -0.23;
    }
    if (dj) {
      const emblem = [
        [-0.17, 0.086],
        [-0.075, 0.008],
        [0, 0.146],
        [0.073, 0.008],
        [0.164, 0.086],
        [0.137, -0.088],
        [-0.135, -0.088],
      ];
      shape(torso, neon, 0, 1.086, 0.49, emblem, 0.016);
      shape(torso, neon, 0, 1.001, -0.485, emblem, 0.014).rotation.y = Math.PI;
      for (const sign of [-1, 1])
        bb(
          torso,
          "#cb35ff",
          sign * 0.188,
          1.265,
          0.425,
          0.035,
          0.25,
          0.048,
          0.014,
        ).rotation.z = -sign * 0.16;
    }
    if (astro) {
      bb(torso, "#5d669e", 0, 0.934, 0.45, 0.537, 0.32, 0.136, 0.056);
      for (let i = 0; i < 3; i++)
        bb(
          torso,
          ["#fc5259", "#40ccff", "#f9e254"][i],
          -0.145 + 0.14 * i,
          0.944,
          0.532,
          0.097,
          0.095,
          0.035,
          0.01,
        );
      bb(torso, navy, 0, 0.99, -0.49, 0.81, 0.86, 0.36, 0.143);
      bb(torso, ice, 0, 0.99, -0.55, 0.787, 0.806, 0.394, 0.131);
      for (const s of [-1, 1])
        cyl(torso, b, s * 0.35, 0.961, -0.535, 0.155, 0.698, 14);
    }
    if (shark || duck || panda) {
      oo(
        torso,
        shark ? "#ffe7db" : duck ? "#ffcf28" : ice,
        0,
        0.93,
        0.186,
        0.452,
        0.505,
        0.365,
      );
      if (shark) {
        cyl(tails, a, 0, 0.32, -0.31, 0.05, 0.65, 5, 0.26).rotation.x = -1.1;
        for (let s of [-1, 1])
          oo(tails, a, s * 0.131, -0.031, -0.46, 0.1, 0.26, 0.092).rotation.z =
            s * 0.81;
      } else oo(tails, panda ? navy : gold, 0, 0.025, -0.171, 0.176);
    }
    if (flame) medal(torso, gold, 0, 1.03, 0.505, 0.214);
    oo(torso, accent, 0, 1.372, -0.046, 0.614, 0.188, 0.564);
    if (panda || flame) {
      oo(torso, accent, 0, 1.32, 0.075, 0.59, 0.153, 0.524).rotation.z = -0.097;
      bb(
        torso,
        accent,
        0.25,
        1.133,
        0.514,
        0.205,
        0.548,
        0.142,
        0.065,
      ).rotation.z = 0.21;
    }
    head.position.y = 2.003;
    if (dj) {
      dot("#181429", 0, 0.02, -0.042, 0.754, 0.739, 0.719);
      dot("#573066", 0, 0.055, -0.36, 0.65, 0.668, 0.417);
      dot("#392443", 0, -0.004, 0.225, 0.735, 0.672, 0.624);
      dot("#a72bc0", 0, -0.035, 0.293, 0.709, 0.631, 0.593);
      dot("#fc52ff", 0, -0.035, 0.337, 0.687, 0.603, 0.592);
      dot("#100e25", 0, -0.035, 0.393, 0.624, 0.554, 0.566);
      const band = hoop(head, "#c4f600", 0, 0.01, -0.032, 0.744, 0.068);
      band.rotation.x = 0;
      band.scale.y = 1.016;
      for (const s of [-1, 1]) {
        for (const [c, x, r, h] of [
          [navy, 0.696, 0.353, 0.18],
          ["#9bdc07", 0.759, 0.326, 0.178],
          [ice, 0.844, 0.286, 0.121],
          ["#af31ff", 0.918, 0.242, 0.064],
          [neon, 0.958, 0.187, 0.039],
        ]) {
          cyl(head, c, x * s, 0.017, -0.035, r, h, low ? 14 : 36).rotation.z =
            Math.PI / 2;
        }
        bb(
          head,
          ice,
          0.984 * s,
          0.014,
          -0.035,
          0.028,
          0.18,
          0.18,
          0.01,
        ).rotation.x = Math.PI * 0.25;
      }
      bb(
        head,
        bright("#80f9ff"),
        0,
        -0.137,
        0.957,
        0.126,
        0.034,
        0.025,
        0.011,
      ).rotation.z = -0.2;
    } else if (duck || shark) {
      dot(a, 0, 0.034, -0.066, 0.781, 0.701, 0.715);
      dot(b, 0, 0.021, 0.197, 0.743, 0.642, 0.524);
      dot(shark ? "#a32b51" : "#f58c12", 0, -0.06, 0.285, 0.675, 0.564, 0.492);
      dot(shell, 0, -0.083, 0.376, 0.548, 0.445, 0.447);
      if (duck) {
        for (const s of [-1, 1]) {
          dot(navy, s * 0.278, 0.37, 0.544, 0.081, 0.104, 0.072);
          dot(ice, s * 0.263, 0.407, 0.612, 0.021);
        }
        dot("#ff7800", 0, 0.216, 0.692, 0.361, 0.103, 0.236);
        dot("#ff9c00", 0, 0.242, 0.702, 0.335, 0.087, 0.24);
        for (const s of [-1, 1])
          dot(
            "#f56010",
            s * 0.059,
            0.752,
            -0.025,
            0.07,
            0.154,
            0.061,
          ).rotation.z = s * -0.58;
      } else {
        cyl(head, a, 0, 0.787, -0.26, 0.019, 0.414, 6, 0.222).rotation.x =
          -0.28;
        for (const s of [-1, 1]) {
          dot(navy, s * 0.61, 0.282, 0.253, 0.094, 0.083, 0.106);
          dot(ice, s * 0.642, 0.309, 0.33, 0.02);
        }
        for (let i = -3; i <= 3; i++) {
          const angle = i * 0.49;
          cyl(
            head,
            ice,
            0.565 * Math.sin(angle),
            -0.072 + 0.519 * Math.cos(angle),
            0.736,
            0.122,
            0.204,
            6,
            0.009,
          ).rotation.z = -angle;
        }
        for (let s of [-1, 1])
          cyl(head, ice, s * 0.298, -0.451, 0.723, 0.012, 0.184, 6, 0.111);
      }
    } else if (panda) {
      dot(ice, 0, 0, 0, 0.785, 0.68, 0.693);
      for (const s of [-1, 1]) {
        dot(navy, s * 0.575, 0.492, -0.126, 0.255);
        dot("#322044", s * 0.589, 0.501, 0.001, 0.155);
        dot(navy, s * 0.292, 0.015, 0.608, 0.208, 0.253, 0.083).rotation.z =
          s * 0.52;
        dot(navy, s * 0.086, -0.182, 0.691, 0.091, 0.024, 0.02).rotation.z =
          s * 0.33;
        bb(
          head,
          gold,
          s * 0.288,
          0.436,
          0.482,
          0.545,
          0.347,
          0.211,
          0.104,
        ).rotation.z = -0.19 * s;
        bb(
          head,
          "#203372",
          s * 0.288,
          0.443,
          0.538,
          0.468,
          0.278,
          0.162,
          0.08,
        ).rotation.z = -0.19 * s;
        bb(
          head,
          "#35caff",
          s * 0.265,
          0.488,
          0.628,
          0.215,
          0.051,
          0.016,
          0.006,
        ).rotation.z = 0.51;
      }
      bb(head, gold, 0, 0.444, 0.555, 0.163, 0.074, 0.083, 0.029);
      dot(navy, 0, -0.113, 0.685, 0.105, 0.072, 0.048);
    } else if (astro) {
      dot("#c3cbee", 0, 0, 0, 0.819, 0.757, 0.785);
      dot(ice, 0, 0.015, 0.09, 0.821, 0.756, 0.754);
      visor("#828ab8", 0.303, 1.58, 1.244, 1.15);
      visor("#110d32", 0.35, 1.507, 1.159, 1.102);
      visor("#172750", 0.382, 1.419, 1.042, 1.084);
      dot("#4daaff", -0.266, 0.295, 0.867, 0.228, 0.069, 0.025).rotation.z =
        0.33;
      dot(ice, -0.446, 0.201, 0.842, 0.068, 0.039, 0.028);
      for (const s of [-1, 1]) {
        cyl(head, b, s * 0.774, 0, 0, 0.316, 0.128, 24).rotation.z =
          Math.PI / 2;
        cyl(head, ice, s * 0.82, 0, 0, 0.266, 0.155, 24).rotation.z =
          Math.PI / 2;
      }
    } else if (flame) {
      dot("#4f263a", 0, 0, 0, 0.688, 0.635, 0.647);
      for (let i = -4; i <= 4; i++) {
        const r = i * 0.41;
        cyl(
          head,
          i % 2 ? "#ff381b" : "#ffa010",
          0.643 * Math.sin(r),
          0.118 + 0.658 * Math.cos(r),
          -0.148,
          0.021,
          0.84,
          6,
          0.253,
        ).rotation.z = -r;
        cyl(
          head,
          i % 2 ? "#381b40" : "#931d39",
          0.479 * Math.sin(r),
          0.098 + 0.496 * Math.cos(r),
          0.073,
          0.023,
          0.846,
          6,
          0.26,
        ).rotation.z = -r;
      }
      visor(navy, 0.393, 1.436, 0.66, 0.652);
      visor("#fd450e", 0.47, 1.344, 0.506, 0.565);
      visor("#ffa922", 0.512, 1.271, 0.405, 0.507);
      for (const s of [-1, 1])
        bb(
          head,
          "#fff060",
          s * 0.321,
          0,
          0.769,
          0.096,
          0.357,
          0.02,
          0.009,
        ).rotation.z = -0.343;
    } else {
      bb(head, "#ab58ea", 0, 0, 0, 1.39, 1.33, 1.317, 0.208);
      bb(head, "#ea8dff", 0, 0.026, 0.031, 1.359, 1.278, 1.308, 0.193);
      for (let i = 0; i < 6; i++)
        bb(
          head,
          ["#28e9ff", "#f947b3", "#6537ef"][i % 3],
          ((i % 3) - 1) * 0.336,
          Math.floor(i / 3) * 0.36 - 0.186,
          -0.64,
          0.321,
          0.342,
          0.061,
          0.014,
        );
      const grin = mesh(
        head,
        cached(
          geos,
          "arc",
          () => new T.TorusGeometry(0.193, 0.041, 6, 12, 2.65),
        ),
        navy,
        0,
        -0.057,
        0.691,
      );
      grin.rotation.z = 3.39;
      for (let i = 0; i < 4; i++)
        bb(
          torso,
          ["#55e6f7", "#ce42ee", "#9a4bff", "#8cfeff"][i],
          i % 2 ? 0.14 : -0.14,
          i < 2 ? 0.884 : 1.172,
          0.468,
          0.272,
          0.273,
          0.055,
          0.025,
        );
    }
    for (const s of [-1, 1]) {
      const eye = group(
        head,
        s * (pix ? 0.262 : dj ? 0.265 : 0.175),
        dj ? 0.036 : pix ? 0.121 : duck ? -0.083 : 0,
        dj ? 0.918 : pix ? 0.693 : panda ? 0.699 : 0.799,
      );
      eyes.push(eye);
      if (dj || pix) {
        eye.rotation.y = dj ? s * 0.395 : 0;
        for (const angle of [-0.79, 0.79])
          bb(
            eye,
            bright(eyeColor),
            0,
            0,
            0,
            0.07,
            0.3,
            0.058,
            0.026,
          ).rotation.z = angle;
      } else if (!flame && !astro) {
        if (panda) eye.position.x = s * 0.276;
        oo(
          eye,
          panda ? ice : navy,
          0,
          0,
          0,
          0.052,
          panda ? 0.044 : 0.109,
          0.037,
        );
      }
      const foot = group(g, s * 0.291, 0.557, 0);
      feet.push(foot);
      oo(foot, lower, 0, -0.119, -0.024, 0.211, 0.276, 0.225);
      bb(foot, navy, 0, -0.44, 0.103, 0.54, 0.177, 0.761, 0.083);
      bb(
        foot,
        duck ? "#ff9a20" : ice,
        0,
        -0.417,
        0.111,
        0.557,
        0.161,
        0.798,
        0.073,
      );
      bb(
        foot,
        duck ? "#ff5710" : b,
        0,
        -0.318,
        0.073,
        0.544,
        0.286,
        0.744,
        0.136,
      );
      bb(
        foot,
        duck ? "#ff8a00" : lower,
        0,
        -0.244,
        0.061,
        0.522,
        0.227,
        0.531,
        0.108,
      );
      bb(foot, accent, 0, -0.141, 0, 0.473, 0.108, 0.457, 0.048);
      if (!low && !duck)
        for (let j = 0; j < 2; j++)
          bb(
            foot,
            ice,
            0,
            -0.238 + j * 0.079,
            0.403 - j * 0.073,
            0.236,
            0.036,
            0.048,
            0.016,
          );
      const arm = group(torso, s * 0.51, 1.245, 0);
      arms.push(arm);
      oo(arm, panda ? navy : jacket, 0, -0.191, 0, 0.207, 0.312, 0.224);
      cyl(arm, accent, 0, -0.355, 0, 0.219, 0.076, 16);
      cyl(arm, lower, 0, -0.429, 0, 0.215, 0.094, 16);
      oo(arm, gloves, 0, -0.578, 0.05, 0.225, 0.218, 0.243);
      oo(arm, gloves, -s * 0.118, -0.514, 0.217, 0.101, 0.12, 0.112);
      if (batch) bake(arm);
      if (batch) bake(foot);
    }
  } else {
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
    if (kind === "fox" || kind === "cat") {
      oo(tails, a, 0.55, 0.04, -0.285, 0.59, 0.25, 0.24).rotation.z = 0.48;
      oo(tails, ivory, 0.985, 0.3, -0.29, 0.326, 0.22, 0.195).rotation.z = 0.73;
      oo(tails, ivory, 1.124, 0.45, -0.29, 0.219, 0.139, 0.14).rotation.z =
        0.96;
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
      oo(
        head,
        bright("#ff718b"),
        s * 0.482,
        -0.176,
        0.908,
        0.085,
        0.033,
        0.021,
      );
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
      if (batch) bake(foot);
      if (batch) bake(arm);
    }
    const smile = mesh(
      head,
      cached(
        geos,
        "smile",
        () => new T.TorusGeometry(0.081, 0.017, 6, 16, 2.46),
      ),
      bright("#69ffff"),
      0,
      -0.129,
      0.946,
    );
    smile.rotation.z = 3.481;
  }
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
      if (batch) bake(fin);
    }
  }
  if (batch) bake(head);
  if (batch) bake(torso);
  if (batch) bake(tails);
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
      if (lobby && index >= 6) {
        feet[i].rotation.y = s * 0.26;
        feet[i].position.x = s * (index === 6 ? 0.371 : 0.316);
        feet[i].position.z = s * 0.128;
      }
      feet[i].rotation.x = air ? s * 0.57 : s * stride * 0.85;
      arms[i].rotation.z = s * (air ? 1.51 : 0.34 + 0.08 * breath);
      arms[i].rotation.x = -s * stride * 0.96 - 0.09;
      if (lobby && index >= 6) {
        torso.rotation.y = 0.08 * Math.sin(t * 2.3);
        arms[i].rotation.z += s * (0.096 + 0.122 * Math.sin(3 * t));
        arms[i].rotation.x += s * 0.27;
      }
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
