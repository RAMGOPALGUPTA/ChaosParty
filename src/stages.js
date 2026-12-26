import { box, orb, cyl, hoop, group, shape, mat, bake, medal } from "./art.js";
import { gateAt, floorZ, islandSafe, lavaPhase } from "./arenas.js";
const dark = "#211644",
  white = "#fffaf5",
  gold = "#ffc221",
  pink = "#ff3167",
  mint = "#32ffd3";
export function stageFloor(g, f, i) {
  const { kind, w, d } = f;
  if (kind === "truck") {
    const tint = ["#1d91fc", "#f52a51", "#ffac0a"][i];
    box(g, dark, 0, -2.9, 0, w - 0.7, 1.42, d - 0.35, 0.22);
    box(g, tint, 0, -1.46, 0, w, 2.75, d, 0.36);
    box(g, white, 0, -0.21, 0, w + 0.02, 0.28, d, 0.1);
    box(g, tint, 0, -0.07, 0, w, 0.14, d, 0.068);
    box(g, dark, 0, -1.57, -d / 2 - 1.8, 6.3, 2.3, 4, 0.45);
    box(g, tint, 0, -0.56, -d / 2 - 1.65, 6.52, 0.44, 4.21, 0.22);
    box(g, "#61eaff", 0, -1.42, -d / 2 - 2, 6.45, 1.18, 2.84, 0.22);
    box(g, "#ffdf24", 0, -2.31, -d / 2 - 3.8, 5.92, 0.46, 0.16, 0.07);
    for (const sign of [-1, 1]) {
      for (const z of [-10, -6, 4.9, 7.55]) {
        cyl(g, dark, sign * 3, -3.24, z, 1.28, 0.85, 16).rotation.z =
          Math.PI / 2;
        cyl(g, "#b6b9ef", sign * 3.46, -3.24, z, 0.78, 0.17, 16).rotation.z =
          Math.PI / 2;
      }
      box(g, white, sign * 2.9, 0.008, 0, 0.18, 0.024, 18.48);
      for (let j = -3; j <= 3; j++) {
        box(g, dark, sign * 3.39, -1.35, j * 2.4, 0.12, 2.1, 0.31);
        box(
          g,
          "#ffffff",
          sign * 0.86,
          0.017,
          j * 2.43,
          1.94,
          0.035,
          0.4,
        ).rotation.y = -sign * 0.46;
      }
      box(g, "#ff1238", sign * 2.42, -1.78, 9.53, 1.14, 0.72, 0.22, 0.09);
      box(g, white, sign * 2.42, -1.75, 9.65, 0.74, 0.27, 0.1);
    }
    bake(g);
  } else if (kind === "vent") {
    box(g, "#642145", 0, -2.5, 0, w, 4.7, d, 0.5, 1);
    box(g, "#ff720b", 0, -0.43, 0, w + 0.02, 0.33, d + 0.02, 0.14, 1);
    box(g, "#392453", 0, -0.2, 0, w, 0.32, d, 0.135, 1);
    for (const sign of [-1, 1])
      for (const j of [-1, 1])
        cyl(g, "#896ab9", 1.72 * sign, 0, 1.72 * j, 0.12, 0.045, 6);
    bake(g);
    g.userData.top = box(
      g,
      "#69459e",
      0,
      -0.06,
      0,
      w - 0.32,
      0.12,
      d - 0.32,
      0.055,
      1,
    );
    g.userData.halo = hoop(g, mint, 0, 0.037, 0, 1.43, 0.09);
  } else {
    box(g, dark, 0, -1.45, 0, w, 2.7, d, 0.34);
    box(g, pink, 0, -0.42, 0, w + 0.04, 0.26, d + 0.04, 0.12);
    box(g, "#5353ab", 0, -0.12, 0, w, 0.24, d, 0.105);
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 8; k++) {
        box(
          g,
          (j + k) % 2 ? "#585db8" : "#6064c0",
          (j - 3.5) * 3,
          0.005,
          (k - 3.5) * 3,
          2.94,
          0.012,
          2.94,
        );
      }
    for (let side of [-1, 1])
      for (let j = 0; j < 30; j++) {
        const z = (j - 14.5) * 0.775,
          c = j % 2 ? gold : dark;
        box(g, c, side * 11.57, 0.017, z, 0.61, 0.027, 0.77).rotation.y = 0.28;
        box(g, c, z, 0.017, side * 11.57, 0.77, 0.027, 0.61).rotation.y = 0.28;
      }
    for (const side of [-1, 1]) {
      for (let j = -3; j <= 3; j++) {
        const tint = j % 2 ? "#33ffe5" : "#ff4077";
        box(g, tint, side * 11.96, 0.49, j * 3.35, 0.47, 0.99, 3.24, 0.17, 1);
        box(g, tint, j * 3.35, 0.49, side * 11.96, 3.24, 0.99, 0.47, 0.17, 1);
      }
    }
    for (const r of [3.1, 4.75, 9.3]) hoop(g, "#c6d5ff", 0, 0.015, 0, r, 0.045);
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      box(
        g,
        gold,
        Math.sin(a) * 4.27,
        0.035,
        Math.cos(a) * 4.27,
        k % 3 ? 0.16 : 0.32,
        0.05,
        0.52,
      ).rotation.y = a;
    }
    box(g, white, 0, 0.044, -1.4, 0.28, 0.061, 3.28);
    box(g, pink, 1, 0.055, 0.57, 0.32, 0.064, 2.45).rotation.y = 1.05;
    cyl(g, gold, 0, 0.06, 0, 0.38, 0.1, 12);
    bake(g);
  }
  return g;
}
function makeBomb(parent) {
  const g = group(parent);
  orb(g, "#211035", 0, 0, 0, 0.55, 0.55, 0.55);
  cyl(g, "#e26831", 0, 0.51, 0, 0.24, 0.27, 12);
  cyl(g, gold, 0, 0.78, 0, 0.076, 0.42, 9).rotation.z = -0.45;
  orb(g, "#ff4024", 0.12, 0.98, 0, 0.19, 0.19, 0.19, true);
  orb(g, white, -0.23, 0.28, 0.36, 0.11, 0.11, 0.11, true);
  hoop(g, pink, 0, 0, 0, 0.54, 0.068);
  bake(g);
  return g;
}
const palette = ["#56f7ff", "#ff5288", "#fbe33c"];
function crate(parent) {
  const g = group(parent);
  const cube = box(g, white, 0, 0, 0, 1.01, 1.01, 1.01, 0.135, 1);
  const corners = group(g);
  for (let i of [-1, 1]) {
    box(corners, dark, 0, i * 0.35, 0, 1.04, 0.105, 1.04);
    box(corners, white, i * 0.32, 0, 0, 0.105, 1.026, 1.026);
  }
  for (let i = 0; i < 4; i++) {
    const side = group(corners);
    side.rotation.y = (i * Math.PI) / 2;
    shape(
      side,
      dark,
      0,
      0,
      0.513,
      [
        [-0.02, 0.29],
        [-0.21, -0.043],
        [-0.02, -0.043],
        [-0.12, -0.29],
        [0.22, 0.058],
        [0.04, 0.058],
        [0.16, 0.29],
      ],
      0.012,
      0.004,
    );
    bake(side);
  }
  bake(corners);
  return { g, cube };
}
export function stageEffects(parent, map, tiles) {
  const root = group(parent),
    moving = [],
    g = group(root);
  let gate, warning, bomb, ring, lava;
  if (map.id === 9) {
    for (let i = -5; i <= 5; i++)
      box(g, "#393651", 0, -4.65, i * 9, 46, 0.2, 9.02);
    for (const side of [-1, 1]) {
      box(g, "#e5edff", side * 14.8, -4.52, 0, 0.19, 0.05, 96);
      box(g, "#ffc065", side * 17, -3.6, 0, 0.76, 2.15, 96);
    }
    for (let i = 0; i < 12; i++) {
      const stripe = group(root);
      for (const side of [-1, 1]) {
        box(stripe, "#eeeaff", side * 4.31, -4.52, 0, 0.23, 0.05, 4.5);
        box(stripe, i % 2 ? pink : white, side * 17, -2.39, 0, 0.91, 0.51, 8);
        box(stripe, "#8162aa", side * (20 + (i % 3)), -2, 0, 3, 3 + (i % 5), 4);
      }
      bake(stripe);
      moving.push(stripe);
    }
    gate = group(root);
    box(gate, dark, 0, 0.43, 0, 7.02, 0.92, 0.77, 0.12);
    for (let j = -4; j <= 4; j++)
      box(
        gate,
        j % 2 ? gold : pink,
        j * 0.72,
        0.49,
        0,
        0.38,
        1,
        0.79,
      ).rotation.z = 0.3;
    bake(gate);
    warning = group(root);
    for (let z = -8; z <= 8; z += 2)
      for (let x of [-1, 1])
        box(warning, "#ff2152", x * 2.39, 0.063, z, 0.49, 0.033, 1.35);
    bake(warning);
  } else if (map.id === 8 || map.id === 10) {
    const factory = map.id === 8;
    if (factory) {
      bomb = makeBomb(root);
      ring = hoop(root, "#ff264f", 0, 0.12, 0, 1.26, 0.145);
    } else {
      lava = group(root);
      for (let j = -6; j <= 6; j++)
        box(lava, "#ff4e0b", 0, -0.31, j * 6, 90, 0.61, 6.025);
      for (let j = 0; j < 145; j++)
        orb(
          lava,
          j % 3 ? "#ffad10" : "#ffcb37",
          Math.sin(j * 62.1) * 19,
          0.025,
          Math.cos(j * 53.43) * 19,
          0.16 + (j % 5) * 0.07,
          0.067,
          0.31,
          true,
        );
      bake(lava);
    }
    for (let i = 0; i < 24; i++) {
      const x = Math.cos((i * Math.PI) / 12) * 21,
        z = Math.sin((i * Math.PI) / 12) * 21;
      if (factory) {
        cyl(g, dark, x, -6, z, 1.68, 10, 12);
        cyl(g, i % 2 ? pink : "#35dbff", x, -1.4, z, 1.75, 0.55, 12);
        cyl(g, dark, x, -0.75, z, 1.46, 0.79, 12);
        cyl(g, gold, x, -0.26, z, 1.16, 0.27, 12);
        for (const side of [-1, 1])
          box(
            g,
            i % 2 ? "#fb8abf" : "#78fbff",
            x + side * 0.5,
            -0.06,
            z,
            0.26,
            0.22,
            1,
          );
      } else {
        const h = 5 + (i % 7);
        cyl(g, "#612052", x, h / 2 - 8, z, 2.1, h, 7, 4.6);
        cyl(g, "#ff9601", x, h - 8, z, 2.05, 0.33, 7);
        for (let k = 1; k < 4; k++)
          orb(
            g,
            "#ffbd24",
            x + 0.41 * k,
            h - 8 + k * 1.31,
            z,
            0.16,
            0.31,
            0.16,
            true,
          );
      }
    }
  }
  bake(g);
  const bonuses = [],
    hazards = [],
    rings = [];
  for (let i = 0; i < 5; i++) {
    const mark = group(root);
    for (const r of [2.72, 2.45]) hoop(mark, "#ff163a", 0, 0.086, 0, r, 0.07);
    for (let j of [-1, 1])
      box(mark, white, 0, 0.095, 0, 0.25, 0.03, 2.4).rotation.y = j * 0.79;
    bake(mark);
    const rock = orb(root, "#ff530a", 0, 0, 0, 0.86, 0.86, 0.86, true);
    hazards.push({ mark, rock });
  }
  for (let i = 0; i < 10; i++) rings.push(hoop(root, gold, 0, 0, 0, 1, 0.046));
  return (s, t) => {
    if (gate) {
      const h = gateAt(s);
      gate.position.set(map.floors[h.lane].x, 0, -h.z);
      warning.visible = h.z > 9 && h.z < 29 && Math.sin(t * 19) > -0.4;
      warning.position.set(gate.position.x, 0, -floorZ(map.floors[h.lane], t));
      tiles.forEach((o, i) => (o.position.z = -floorZ(map.floors[i], t)));
      moving.forEach((o, i) => (o.position.z = ((i * 8 + t * 24) % 96) - 48));
    }
    if (bomb) {
      const p = s.players[s.fuse?.owner];
      ring.visible = bomb.visible = !!p;
      if (p) {
        bomb.position.set(p.x, p.y + 3.08 + 0.11 * Math.sin(t * 9), -p.z);
        ring.position.set(p.x, 0.128, -p.z);
        ring.scale.setScalar(
          1.1 + 0.16 * Math.sin(t * (s.fuse.end - t < 2 ? 26 : 11)),
        );
      }
    }
    if (lava) {
      const v = lavaPhase(s);
      lava.position.y = -3.5 + v.depth * 3.29;
      tiles.forEach((tile, i) => {
        const safe = islandSafe(s.seed, i, v.wave);
        tile.position.y = safe ? 0 : -v.depth * 2.3;
        tile.userData.halo.visible = v.warning && safe;
        tile.userData.top.material = mat(
          !v.warning
            ? "#774da4"
            : safe
              ? "#048d86"
              : Math.sin(t * 11) > 0.15
                ? "#fa3449"
                : "#db4a26",
        );
      });
    }
    s.boxes.forEach((a, i) => {
      const b = (bonuses[i] ??= crate(root));
      b.g.visible = a.ready <= t;
      b.cube.material = mat(palette[a.kind]);
      b.g.rotation.y = t * 2.46;
      b.g.position.set(a.x, 1 + 0.13 * Math.sin(t * 4 + i), -a.z);
    });
    hazards.forEach(({ mark, rock }, i) => {
      const h = s.hazards[i];
      mark.visible = rock.visible = !!h;
      if (!h) return;
      mark.position.set(h.x, 0, -h.z);
      mark.rotation.y = t * 4;
      rock.position.set(h.x, 0.4 + Math.min(22, (h.due - t) * 13), -h.z);
    });
    rings.forEach((o, i) => {
      const e = s.vfx[i];
      o.visible = !!e && t - e.t < 0.33;
      if (!o.visible) return;
      o.material = mat(
        e.kind === "blast" ? pink : e.kind === "escape" ? mint : gold,
      );
      o.position.set(e.x, 0.16, -e.z);
      o.scale.setScalar(0.25 + (t - e.t) * (e.kind === "blast" ? 11 : 5));
    });
  };
}
