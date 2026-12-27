import * as T from "three";
import {
  group,
  box as block,
  cyl as cylinder,
  orb,
  hoop,
  bake,
  discard,
} from "./art.js";
import { center, hash, section, widthAt, gateX } from "./rally.js";
import { surface } from "./surface.js";

const ghostPaint = new T.MeshBasicMaterial({
  color: 0x5afcff,
  transparent: true,
  opacity: 0.48,
  depthWrite: false,
});
const gold = "#ffbf08",
  cream = "#fff8ce",
  red = "#ff1949",
  navy = "#201747",
  mint = "#15ffc1",
  cyan = "#41f5ff";

// Keep randomly sized road parts out of the global geometry cache. Bake
// the scale into each chunk before it is streamed into view.
function box(g, color, x, y, z, w, h, d, r) {
  if (r) return block(g, color, x, y, z, w, h, d, r);
  const o = block(g, color, x, y, z, 1, 1, 1);
  o.scale.set(w, h, d);
  return o;
}
function cyl(g, color, x, y, z, r, h, n, r2) {
  const o = cylinder(g, color, x, y, z, r, 1, n, r2);
  o.scale.y = h;
  return o;
}
function pave(parent, m, z0, hd) {
  const points = [],
    uv = [],
    indices = [];
  for (let i = 0; i <= 12; i++) {
    const z = z0 + (i * section) / 12,
      w = widthAt(m, z),
      x = center(m, z);
    points.push(x - w, 0, -z, x + w, 0, -z);
    uv.push(0, i / 4, 2, i / 4);
    if (i)
      indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const road = new T.Mesh(geo, surface(m.night, false, hd));
  road.receiveShadow = true;
  road.userData.own = true;
  parent.add(road);
  for (const side of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const z = z0 + 2.5 * i;
      const edge = (at) => center(m, at) + side * widthAt(m, at);
      const len = Math.hypot(2.5, edge(z + 2.5) - edge(z)),
        x = (edge(z) + edge(z + 2.5)) / 2;
      const yaw = -Math.atan2(edge(z + 2.5) - edge(z), 2.5);
      box(
        parent,
        m.night ? navy : i % 2 ? cream : red,
        x,
        -0.34,
        -z - 1.25,
        0.45,
        1.76,
        len + 0.06,
      ).rotation.y = yaw;
      box(
        parent,
        m.night ? (i % 2 ? "#fc45ad" : cyan) : gold,
        x,
        0.57,
        -z - 1.25,
        0.52,
        0.12,
        len + 0.06,
      ).rotation.y = yaw;
      if (i % 2 === 0) {
        const bx = center(m, z + 1.25) + side * 3.1;
        box(
          parent,
          m.night ? "#acb9ff" : cream,
          bx,
          0.017,
          -z - 1.25,
          0.14,
          0.025,
          2.2,
        ).rotation.y = yaw;
      }
    }
}
function landscape(g, map, i, hd) {
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const z = i * section + j * 7.5,
        key = i * 8 + j * 2 + side;
      const x =
        center(map, z) + side * (widthAt(map, z) + 6 + hash(map.seed, key) * 3);
      const h = 5 + hash(map.seed + 12, key) * 11;
      if (map.night) {
        box(g, navy, x, h / 2 - 5, -z, 5.25, h + 4, 5.8);
        box(g, j % 2 ? cyan : "#ff33ae", x, h - 2.9, -z, 5.31, 0.33, 5.85);
        for (let k = 0; k < 4; k++)
          box(
            g,
            k % 2 ? "#7768ff" : "#ed58c6",
            x - side * 2.65,
            h - 4.1 - k * 1.6,
            -z,
            0.11,
            0.58,
            3.5,
          );
        box(g, "#32236e", x + side * 14, h - 6, -z, 9, h * 2 + 5, 9);
        box(g, cyan, x + side * 10, h - 6, -z + 4.51, 0.32, h * 2 + 5, 0.16);
      } else {
        const tint = hd ? surface(false, true, true) : "#e36c43";
        cyl(g, tint, x, h / 2 - 8, -z, 3.2, h + 5, 7, 5.3);
        for (let k = 0; k < 3; k++)
          cyl(
            g,
            ["#ff9960", "#c94243", "#ffbc6c"][k],
            x,
            h - 5.4 + k * 0.66,
            -z,
            3.19 - 0.21 * k,
            0.69,
            7,
            3.66 - 0.21 * k,
          );
        cyl(g, "#b85565", x + side * 15, h - 12, -z, 6, h * 2 + 10, 7, 10);
        if (j === 2) {
          const px = x - side * 4.4;
          cyl(g, "#00ae81", px, -0.4, -z, 0.49, 6, 8);
          orb(g, "#1ee194", px, 2.66, -z, 0.47, 0.52, 0.47, true);
          for (const sign of [-1, 1]) {
            cyl(
              g,
              "#00ad83",
              px,
              1,
              -z + sign * 0.8,
              0.29,
              1.95,
              8,
            ).rotation.x = Math.PI / 2;
            cyl(g, "#20cb83", px, 1.6, -z + sign * 1.56, 0.29, 1.4, 8);
          }
        }
      }
    }
}
function marker(g, x, z, tint) {
  const hoopGroup = group(g, x, 1.59, -z);
  hoop(hoopGroup, tint, 0, 0, 0, 2.29, 0.22).rotation.x = 0;
  hoop(hoopGroup, cream, 0, 0, 0, 2.07, 0.065).rotation.x = 0;
  for (let side of [-1, 1]) {
    box(hoopGroup, tint, side * 0.41, -1.52, 1, 0.36, 0.08, 1.38).rotation.y =
      side * 0.76;
    box(
      hoopGroup,
      tint,
      side * 0.41,
      -1.52,
      2.35,
      0.36,
      0.08,
      1.38,
    ).rotation.y = side * 0.76;
  }
  bake(hoopGroup);
}
function hurdle(g, x, z, w) {
  box(g, red, x, 0.42, -z, w, 0.9, 0.68);
  box(g, "#ff8f68", x, 0.9, -z, w, 0.1, 0.71);
  for (let j = -Math.floor(w * 0.38); j <= Math.floor(w * 0.38); j++) {
    box(g, cream, x + j * 1.24, 0.46, -z + 0.36, 0.38, 0.83, 0.07).rotation.z =
      -0.42;
  }
}
function buildGate(g, m, gate) {
  const { x, z, kind, half: w, lane } = gate;
  if (kind === "ring") marker(g, gateX(m, gate, 0), z, gold);
  if (kind === "double") {
    marker(g, x + lane * 4.5, z, gold);
    marker(g, x - lane * 4.5, z, cyan);
    for (let j = 0; j < 2; j++)
      orb(
        g,
        gold,
        x + lane * 4.5 + (j - 0.5) * 0.9,
        1.53,
        -z,
        0.39,
        0.39,
        0.39,
        true,
      );
  }
  if (kind === "fork") {
    marker(g, x - lane * 4.4, z, mint);
    marker(g, x + lane * 4.4, z, gold);
    hurdle(g, x + (lane * (w + 1)) / 2, z, w - 1);
    box(g, navy, x, 1.45, -z, 1.55, 2.9, 1.3, 0.21);
    for (let k = 0; k < 3; k++)
      box(g, gold, x, 0.5 + k * 0.85, -z + 0.69, 1.44, 0.29, 0.08);
  }
  if (kind === "bar") hurdle(g, x, z, w * 2);
  if (kind === "swing") {
    const obj = group(g);
    orb(obj, red, 0, 0.91, 0, 1.38, 1.38, 1.38, true);
    hoop(obj, gold, 0, 0.91, 0, 1.34, 0.115);
    for (const side of [-1, 1])
      hoop(obj, navy, 0, 0.91, 0, 1.37, 0.09).rotation.x = side * 0.91;
    bake(obj);
    box(g, red, x, 0.028, -z, w * 2, 0.045, 0.31);
    return obj;
  }
  if (["bank", "finish", "start"].includes(kind)) {
    const finish = kind === "finish";
    for (let side of [-1, 1]) {
      box(g, navy, x + side * w, 3, -z, 1, 7, 1.2);
      box(g, mint, x + side * w, 3, -z + 0.64, 0.55, 6, 0.1);
      for (let j = 0; j < 3; j++)
        box(
          g,
          gold,
          x + side * (w + 1),
          5.6 - j * 0.78,
          -z,
          2.65,
          0.51,
          0.64,
        ).rotation.z = side * 0.36;
    }
    box(g, navy, x, 6.4, -z, 2 * w + 2, 1.98, 1.25);
    for (let j = 0; j < 20; j++)
      for (let k = 0; k < 2; k++) {
        const tint =
          (j + k) % 2 ? navy : finish || kind === "start" ? cream : mint;
        box(
          g,
          tint,
          x + ((j - 9.5) * w) / 10,
          6 + k * 0.82,
          -z + 0.645,
          w / 10,
          0.81,
          0.07,
        );
        box(
          g,
          tint,
          x + ((j - 9.5) * w) / 10,
          0.02,
          -z + k * 0.74,
          w / 10,
          0.03,
          0.75,
        );
      }
  }
}
export function rallyScene(root, map, hd) {
  const loaded = new Map(),
    arcs = [];
  const ghost = group(root);
  orb(ghost, ghostPaint, 0, 1.23, 0, 0.63, 0.6, 0.58, true);
  orb(ghost, ghostPaint, 0, 0.59, 0, 0.42, 0.5, 0.42, true);
  for (const side of [-1, 1])
    orb(ghost, ghostPaint, side * 0.3, 0.16, 0, 0.19, 0.19, 0.27, true);
  hoop(ghost, ghostPaint, 0, 1.99, 0, 0.45, 0.065);
  for (let i = 0; i < 8; i++)
    arcs.push(box(root, cyan, 0, 0, 0, 0.12, 0.12, 1));
  return (s, t, ids) => {
    ghost.visible = !!s.ghost && t < s.ghost.time && t > 0.8;
    if (ghost.visible)
      ghost.position.set(
        s.ghost.x,
        s.ghost.y + 0.08 * Math.abs(Math.sin(t * 9)),
        -s.ghost.z,
      );
    const needed = new Set();
    for (const id of ids) {
      const p = s.players[id];
      const focus =
        p.finish || p.out
          ? s.players.find((q) => !q.bot && !q.out && !q.finish) ||
            s.players.find((q) => !q.out && !q.finish) ||
            p
          : p;
      for (
        let j = Math.max(-1, focus.cp - 1);
        j <= Math.min(map.floors.length - 1, focus.cp + (hd ? 6 : 4));
        j++
      )
        needed.add(j);
    }
    for (const [i, v] of loaded)
      if (!needed.has(i)) {
        discard(v.g);
        loaded.delete(i);
      }
    for (const i of needed) {
      const gate = map.floors[i];
      if (!loaded.has(i)) {
        const g = group(root);
        pave(g, map, i * section, hd);
        landscape(g, map, i, hd);
        const obj = gate && buildGate(g, map, gate);
        bake(g);
        g.traverse((o) => {
          if (o.isMesh && o.material.isMeshPhongMaterial) o.castShadow = true;
        });
        loaded.set(i, { g, obj });
      }
      const { obj } = loaded.get(i);
      if (obj) {
        obj.position.set(gateX(map, gate, t), 0, -gate.z);
        obj.rotation.z = 3 * t;
      }
    }
    arcs.forEach((o, i) => {
      const p = s.players[i],
        q = s.players[p?.lockedBy];
      o.visible = !!p?.warning && !!q;
      if (!o.visible) return;
      o.position.set((p.x + q.x) / 2, 1.1, -(p.z + q.z) / 2);
      o.scale.z = Math.hypot(p.x - q.x, p.z - q.z);
      o.rotation.y = -Math.atan2(p.x - q.x, p.z - q.z);
    });
  };
}
