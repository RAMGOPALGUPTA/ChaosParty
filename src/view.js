import { frosted, trampoline, candyPark } from "./candy.js";
import { rallyScene } from "./rallyView.js";
import { center } from "./rally.js";
import { sky, scatter, shadows, speedPass } from "./surface.js";
import { stageEffects, stageFloor } from "./stages.js";
import { Software } from "./software.js";
import * as T from "three";
import {
  group,
  box,
  orb,
  cyl,
  hoop,
  shape,
  medal,
  bake,
  shadow,
  discard,
  chibi,
  lighting,
  mat,
} from "./art.js";
import {
  angleOf,
  ballX,
  spikeHeight,
  floorX,
  zoneAt,
  random,
  under,
  clamp,
} from "./world.js";

const colors = [
  "#43b5ff",
  "#ff683a",
  "#9d68ff",
  "#2fcde4",
  "#00cba8",
  "#f48a45",
  "#624de6",
  "#bdf8ff",
];
const inks = [
  "#3233b3",
  "#85184d",
  "#4d1aa1",
  "#5633bb",
  "#1747ae",
  "#732e3e",
  "#332488",
  "#2671c0",
];
const yellow = "#ffbd00",
  pink = "#ff1877",
  white = "#fffefa";
const reducedMotion =
  typeof matchMedia !== "undefined" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(48, 1, 0.06, 220);
const canvas = document.querySelector("canvas");
const context = canvas.getContext("webgl2", {
  alpha: true,
  antialias: true,
  powerPreference: "high-performance",
});
const renderer = context
  ? new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  : new Software(canvas);
renderer.setClearColor(0, 0);
lighting(scene);
const setSun = context ? shadows(renderer, scene) : null;
let streak = null,
  blurEnabled = true;
export function motion(value) {
  blurEnabled = value;
}

let world,
  hero,
  orbit = 0,
  arena,
  quality = 1,
  spin = false,
  drag = 0;
function clear() {
  if (world) {
    if (world === greenRoom) world.removeFromParent();
    else discard(world);
  }
  scene.background = scene.environment = null;
  setSun?.(false);
  world = group(scene);
  arena = null;
  lineup = [];
  hero = null;
  spin = false;
  camera.clearViewOffset();
}
let greenRoom,
  wardrobe = [],
  lineup = [],
  hits = [],
  selectPilot,
  originX,
  originY;
export function choosePilot(callback) {
  selectPilot = callback;
}
export function lobby(skin, hat = 0) {
  clear();
  scene.fog = null;
  if (greenRoom) {
    world.removeFromParent();
    world = greenRoom;
    scene.add(world);
  } else greenRoom = world;
  const deck = [11, 10, 7, 6, 8, 9, 12];
  const existing = deck.indexOf(skin);
  if (existing >= 0) deck[existing] = 6;
  deck[3] = skin;
  lineup = deck.map((id, i) => {
    const item = i === 3 ? hat : 0;
    const prior = wardrobe.find((p) => p.id === id && p.item === item);
    if (prior) return prior;
    const outfit = chibi(
      world,
      id,
      context ? false : "medium",
      item,
      !!context,
    );
    if (context && quality) scatter(outfit.g);
    const shade = shadow(world, 0, 0, 0, 1, 1);
    shade.rotation.x = -1.35;
    return { ...outfit, id, shade, item };
  });
  for (const old of wardrobe)
    if (!lineup.includes(old)) {
      discard(old.g);
      old.shade.removeFromParent();
    }
  wardrobe = lineup;
  hero = lineup[3];
  orbit = 0.31;
  hits = [];
}
function drawCast(w, h, time) {
  const aspect = w / h,
    portrait = aspect < 1.06,
    clock = reducedMotion ? 0 : time;
  const depth = 20;
  camera.fov = 21;
  camera.aspect = aspect;
  camera.position.set(0, 0, depth);
  camera.rotation.set(0, 0, 0);
  camera.updateProjectionMatrix();
  const focal = 1 / (2 * Math.tan((camera.fov * Math.PI) / 360));
  hits = [];
  for (let i = 0; i < lineup.length; i++) {
    const { g, pose, id, shade } = lineup[i],
      k = i - 3;
    const main = k === 0,
      phone = portrait && aspect < 0.74;
    const visible = !portrait || Math.abs(k) <= (phone ? 1 : 2);
    shade.visible = g.visible = visible;
    if (!visible) continue;
    const center = portrait ? 0.5 : 0.467;
    const xx =
      center +
      (portrait
        ? (phone ? 0.244 : 0.155) * k
        : [-0.312, -0.209, -0.115, 0, 0.115, 0.202, 0.278][i]);
    const foot = portrait
      ? main
        ? 0.622
        : 0.574 - 0.016 * Math.abs(k)
      : main
        ? 0.721
        : 0.688 - 0.018 * Math.abs(k);
    const factor = portrait
      ? Math.min(0.305, aspect * (phone ? 0.62 : 0.375))
      : Math.min(0.442, aspect * 0.267);
    const height = factor * [0.64, 0.68, 0.745, 1, 0.745, 0.644, 0.586][i];
    const range = (2.78 * focal) / height;
    const x = ((xx - 0.5) * aspect * range) / focal,
      y = ((0.5 - foot) * range) / focal;
    g.position.set(x, y, depth - range);
    g.rotation.y = main
      ? orbit + 0.078 * Math.sin(clock * 1.3)
      : (xx - 0.5) * 0.64 +
        Math.sign(k) * 0.125 +
        0.095 * Math.sin(clock * 1.51 + i * 1.72);
    g.rotation.x = 0.038;
    g.scale.setScalar(id < 6 ? 0.875 : 1);
    pose(clock + i * 1.31, 0, false, false, true);
    shade.position.set(x, y + 0.02, depth - range - 0.34);
    shade.scale.set(1.4, 0.87, 1);
    hits.push({ x: xx * w, y: foot * h, h: height * h, id, main });
  }
  renderer.render(scene, camera);
}
canvas.onpointerdown = (e) => {
  if (!arena) {
    canvas.setPointerCapture(e.pointerId);
    spin = true;
    drag = originX = e.clientX;
    originY = e.clientY;
  }
};
canvas.onpointermove = (e) => {
  if (spin) {
    orbit += (e.clientX - drag) * 0.012;
    drag = e.clientX;
  }
};
canvas.onpointerup = (e) => {
  if (
    spin &&
    !arena &&
    Math.hypot(e.clientX - originX, e.clientY - originY) < 8
  ) {
    const hit = hits
      .filter(
        (o) =>
          Math.abs(o.x - e.clientX) < o.h * 0.39 &&
          e.clientY < o.y &&
          e.clientY > o.y - o.h,
      )
      .sort((a, b) => Math.abs(a.x - e.clientX) - Math.abs(b.x - e.clientX))[0];
    if (hit) selectPilot?.(hit.id, hit.main);
  }
  spin = false;
};
canvas.onlostpointercapture = () => (spin = false);
function startSize() {
  const w = innerWidth,
    h = innerHeight;
  const ratio = Math.min(
    devicePixelRatio,
    quality ? 1.75 : 1,
    Math.sqrt((quality ? 2450000 : 920000) / (w * h)),
  );
  if (
    canvas.width !== Math.floor(w * ratio) ||
    canvas.height !== Math.floor(h * ratio)
  ) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
  }
}
export function resolution(q) {
  quality = q;
  startSize();
}
function platform(parent, f, i, map) {
  let { x, z, w, d, kind } = f,
    g = group(parent, x, 0, -z);
  const c = map.id === 0 && i % 3 === 2 ? "#43d4ee" : colors[map.id],
    base = inks[map.id];
  if (map.id === 13) return frosted(g, f, i);
  if (map.id >= 8) return stageFloor(g, f, i);
  if (kind === "disc") {
    cyl(g, base, 0, -0.83, 0, 12.5, 1.24, 80, 11.55);
    cyl(g, c, 0, -0.14, 0, 12.5, 0.28, 80);
    hoop(g, yellow, 0, -0.27, 0, 12.49, 0.115);
    for (let r of [2, 5, 8, 11.7]) hoop(g, "#8bffec", 0, 0.003, 0, r, 0.038);
    bake(g);
    return g;
  }
  if (kind === "tile") {
    const top = box(
      g,
      ["#07dbef", "#19afff", "#9080ff"][
        (Math.abs(Math.round(x / 2.4)) + Math.round(z / 2.4) + 9) % 3
      ],
      0,
      -0.2,
      0,
      w,
      0.4,
      d,
      0.13,
      1,
    );
    box(g, base, 0, -0.6, 0, w - 0.09, 0.65, d - 0.09, 0.17, 1);
    g.userData.top = top;
    return g;
  }

  if (map.id === 5) {
    const count = Math.ceil(d / 0.8);
    box(g, base, 0, -0.67, 0, w - 0.14, 0.8, d - 0.18, 0.19);
    for (let j = 0; j < count; j++)
      box(
        g,
        j % 2 ? "#e8814a" : "#ffae5a",
        0,
        -0.16,
        ((j + 0.5 - count / 2) * d) / count,
        w,
        0.32,
        d / count - 0.038,
        0.06,
        1,
      );
    for (let side of [-1, 1]) {
      for (let end of [-1, 1]) {
        const x = side * (w / 2 - 0.35),
          z = end * (d / 2 - 0.35);
        cyl(g, "#633a51", x, -0.75, z, 0.33, 1.6, 10);
        cyl(g, "#ffe597", x, 0.076, z, 0.25, 0.036, 10);
        hoop(g, "#ffe597", x, -0.34, z, 0.35, 0.065);
      }
      for (let j = -3; j <= 3; j++)
        if (!i)
          box(
            g,
            "#fff6bc",
            j * 0.85,
            0.005,
            side * 6.72,
            0.58,
            0.025,
            0.25,
          ).rotation.y = 0.38;
    }
    if (!i) {
      hoop(g, white, 0, 0.015, 0, 4.86, 0.056);
      hoop(g, white, 0, 0.015, 0, 2, 0.06);
      const star = medal(g, "#fff9c9", 0, 0.027, 0, 1.44);
      star.rotation.x = -Math.PI / 2;
      star.scale.z = 0.012;
    }
    bake(g);
    return g;
  }
  if (map.id === 6) {
    box(g, "#12123d", 0, -0.65, 0, w, 1.25, d, 0.48);
    box(g, i ? "#7760e9" : "#423dbb", 0, -0.16, 0, w, 0.32, d, 0.14);
    for (let side of [-1, 1]) {
      box(g, "#50ffea", 0, 0.012, (d / 2 - 0.26) * side, w - 0.65, 0.025, 0.09);
      box(g, "#50ffea", (w / 2 - 0.26) * side, 0.012, 0, 0.09, 0.025, d - 0.65);
      box(g, "#ff5bcb", 0, -0.56, (side * d) / 2, w - 0.95, 0.099, 0.08);
    }
    hoop(g, "#a597ff", 0, 0.013, 0, 2.62, 0.04);
    bake(g);
    return g;
  }
  if (kind === "ice") {
    box(g, "#2389cb", 0, -0.93, 0, w - 0.32, 1.54, d - 0.32, 0.6);
    box(g, "#60ebff", 0, -0.42, 0, w, 0.7, d, 0.31);
    box(g, "#c5faff", 0, -0.135, 0, w, 0.27, d, 0.117);
    for (let j = 0; j < 6; j++) {
      const x = ((j - 2.5) * w) / 6;
      cyl(
        g,
        "#a8f7ff",
        x,
        -1.09,
        d / 2 - 0.2,
        0.48,
        1.48 + (j % 3) * 0.47,
        5,
        0.015,
      );
      box(
        g,
        white,
        x,
        0.01,
        (j % 2 ? 1 : -1) * 2.58,
        0.095,
        0.018,
        2,
      ).rotation.y = -0.5;
    }
    for (let side of [-1, 1])
      box(g, "#008fc6", side * 0.7, 0.015, 0, 1.75, 0.027, 0.3).rotation.y =
        -side * 0.5;
    bake(g);
    return g;
  }
  if (kind === "forge") {
    box(g, "#2c183e", 0, -0.89, 0, w, 1.74, d, 0.37);
    box(g, "#4a3a60", 0, -0.12, 0, w, 0.24, d, 0.098);
    for (let side of [-1, 1]) {
      box(g, "#ff4000", side * (w / 2 - 0.21), 0.001, 0, 0.31, 0.026, d - 0.35);
      for (let j = 0; j < 10; j++) {
        box(
          g,
          j % 2 ? "#ffb20c" : "#211738",
          side * (w / 2 - 0.7),
          0.015,
          ((j - 4.5) * (d - 1)) / 10,
          0.54,
          0.031,
          (d - 1) / 10 - 0.036,
        ).rotation.y = 0.18;
      }
      box(g, "#ff5c05", 0, -0.54, (side * d) / 2, w - 0.73, 0.23, 0.06);
    }
    for (let k = -1; k <= 1; k++)
      box(g, "#665979", 0, 0.01, k * d * 0.25, w - 2, 0.023, 0.075);
    bake(g);
    return g;
  }
  box(g, base, 0, -0.98, 0, w - 0.28, 1.7, d - 0.28, 0.53);
  box(g, i % 2 ? pink : yellow, 0, -0.57, 0, w, 0.57, d, 0.234);
  box(g, kind === "goal" ? "#00dcb3" : c, 0, -0.24, 0, w, 0.48, d, 0.215);
  for (let s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      box(
        g,
        j % 2 ? white : i % 2 ? pink : yellow,
        (w / 2 - 0.42) * s,
        0.012,
        ((j - 2.5) * (d - 0.46)) / 6,
        0.53,
        0.033,
        (d - 0.46) / 6 - 0.032,
        0.015,
      );
    }
    box(g, white, 0, 0.012, (d / 2 - 0.43) * s, w - 1.45, 0.026, 0.12);
    if (map.race) {
      const h = group(g, s * (w / 2 - 0.83), 0, d / 2 - 1);
      cyl(h, base, 0, 0.58, 0, 0.082, 1.16, 10);
      orb(h, yellow, 0, 1.27, 0, 0.15, 0.15, 0.15, true);
      shape(
        h,
        i % 2 ? pink : yellow,
        0,
        1.15,
        0,
        [
          [0, 0],
          [s * 0.75, -0.24],
          [0, -0.49],
        ],
        0.044,
      );
      bake(h);
    }
  }
  for (let k = 1; k < 5; k++) {
    box(
      g,
      map.id === 1 ? "#ff935f" : "#70d9ff",
      0,
      0.004,
      (k / 5 - 0.5) * d,
      w - 2,
      0.014,
      0.044,
    );
    box(
      g,
      map.id === 1 ? "#ff935f" : "#70d9ff",
      (k / 5 - 0.5) * w,
      0.004,
      0,
      0.044,
      0.014,
      d - 2,
    );
  }
  if (map.race && (kind === "goal" || !i)) {
    for (let j = 0; j < 22; j++)
      for (let k = 0; k < 2; k++)
        box(
          g,
          (j + k) % 2 ? white : base,
          (j - 10.5) * 0.65,
          0.032,
          k * 0.65 + (i ? 0 : -2.75),
          0.65,
          0.026,
          0.65,
        );
    if (i) {
      for (let s of [-1, 1]) {
        cyl(g, pink, s * 7, 2.7, 0, 0.38, 5.4);
        orb(g, yellow, s * 7, 5.4, 0, 0.7);
        for (let j = 1; j <= 4; j++) cyl(g, white, s * 7, j, 0, 0.39, 0.32);
      }
      box(g, base, 0, 5.35, 0, 14, 1.52, 0.87, 0.42);
      for (let j = -2; j <= 2; j++) medal(g, yellow, j * 2, 5.35, 0.41, 0.585);
    }
  }
  bake(g);
  return g;
}
function pinwheel(parent, h) {
  const g = group(parent, h.x, 0, -h.z);
  cyl(g, "#6b2480", 0, 0.41, 0, 0.58, 0.8, 24);
  cyl(g, pink, 0, 0.88, 0, 0.55, 0.83, 24);
  orb(g, yellow, 0, 1.27, 0, 0.56, 0.286, 0.56);
  const beam = cyl(g, pink, 0, 0.535, 0, 0.289, h.r * 2, 18);
  beam.rotation.z = Math.PI / 2;
  for (let s of [-1, 1]) {
    for (let k = 1; k < h.r; k += 1.35)
      cyl(g, white, s * k, 0.535, 0, 0.298, 0.39, 18).rotation.z = Math.PI / 2;
    orb(g, yellow, s * h.r, 0.535, 0, 0.378, 0.378, 0.378, true);
  }
  bake(g);
  return g;
}
function pad(parent, p) {
  const g = group(parent, p.x, 0.041, -p.z);
  box(g, "#1646cd", 0, 0, 0, 3.2, 0.078, 2.4, 0.036);
  for (let i = -1; i <= 1; i++)
    for (let s of [-1, 1])
      box(
        g,
        "#61ffdf",
        s * 0.51,
        0.052,
        i * 0.68,
        1.264,
        0.048,
        0.287,
      ).rotation.y = -s * 0.416;
  bake(g);
}
function setting(parent, map) {
  const g = group(parent),
    rand = random(420);
  if (map.id === 2) {
    // Floating crystal clusters beyond the breakaway grid.
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        r = 20 + rand() * 8,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = rand() * 8 - 9;
      cyl(g, "#542198", x, y, z, 2.24, 5.6, 6, 0.15);
      cyl(g, "#e26ef5", x, y + 2.82, z, 2.32, 0.31, 6, 2.19);
      for (let j = -1; j <= 1; j++) {
        const h = j ? 2.45 : 4.3;
        cyl(
          g,
          j ? "#3dbaff" : "#53ffe7",
          x + j,
          y + 2.89 + 0.38 * h,
          z,
          0.57,
          h,
          5,
          0.37,
        );
        cyl(
          g,
          j ? "#9fe1ff" : "#d5ffff",
          x + j,
          y + 2.89 + 0.88 * h + 0.51,
          z,
          0.013,
          1.02,
          5,
          0.57,
        );
      }
    }
  } else if (map.id === 3) {
    // A ring of candy-coloured striped festival tents.
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9,
        x = Math.cos(a) * 23,
        z = Math.sin(a) * 23,
        y = rand() * 4 - 3;
      const tint = [pink, "#8c43ff", "#ff9a00"][i % 3];
      cyl(g, "#ffcf6f", x, y - 4, z, 2.5, 8, 12);
      cyl(g, tint, x, y, z, 2.9, 0.66, 12);
      cyl(g, white, x, y + 1, z, 1.89, 1.38, 12, 2.9);
      cyl(g, tint, x, y + 2.8, z, 0.045, 2.25, 12, 1.89);
      orb(g, yellow, x, y + 4.06, z, 0.36, 0.36, 0.36, true);
    }
  } else if (map.id === 4) {
    // Surround the spinning disc with a sunken turbine track.
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18,
        x = 17 * Math.cos(a),
        z = 17 * Math.sin(a),
        y = -6 + Math.sin(4 * a);
      cyl(g, "#134888", x, y - 3, z, 1.19, 8, 8);
      cyl(g, i % 2 ? "#21f8d0" : yellow, x, y + 1, z, 1.25, 0.52, 8);
      cyl(g, "#193965", x, y + 1.42, z, 0.72, 0.37, 8);
    }
    for (let r of [14.5, 19.3]) hoop(g, "#1be6eb", 0, -5, 0, r, 0.17);
  } else if (map.id === 1 || map.id === 7) {
    for (let i = 0; i < 36; i++) {
      const x = (i % 2 ? -1 : 1) * (18 + rand() * 16),
        z = 18 - i * 5.8,
        h = 4 + Math.round(rand() * 10);
      if (map.id === 1) {
        cyl(g, "#3b214b", x, h / 2 - 6, z, 2.4, h, 8, 5);
        cyl(g, "#ff9412", x, h - 6, z, 2.5, 0.48, 8, 2.5);
        cyl(g, "#ff4a04", x, h - 5.72, z, 1.85, 0.25, 8);
        for (let j = 1; j < 4; j++)
          orb(
            g,
            "#ffc330",
            x + rand(),
            h - 6 + j * 1.35,
            z,
            0.19,
            0.31,
            0.19,
            true,
          );
      } else {
        cyl(g, "#56a4ee", x, h / 2 - 6, z, 0.08, h * 1.7, 6, 5);
        cyl(g, "#e4ffff", x, h * 1.075 - 6, z, 0.09, h * 0.55, 6, 1.68);
      }
    }
    for (let z = 24; z > -map.goal - 33; z -= 9)
      box(
        g,
        map.id === 1 ? "#fb4b17" : "#61d8fa",
        0,
        -5.68,
        z,
        140,
        0.15,
        9.02,
      );
  } else if (map.id === 5) {
    for (let z = -60; z <= 60; z += 10)
      box(g, "#00acce", 0, -3.5, z, 130, 0.2, 10.01);
    for (let i = 0; i < 62; i++)
      box(
        g,
        i % 2 ? "#5ae5f3" : "#138ab9",
        rand() * 60 - 30,
        -3.38,
        rand() * 52 - 26,
        2,
        0.036,
        0.14,
      );
    for (let side of [-1, 1]) {
      const boat = group(g, side * 14, -2.52, -12);
      box(boat, "#b53b44", 0, 0, 0, 5, 1.55, 2, 0.64);
      box(boat, white, 0, 0.48, 0, 5.05, 0.33, 2.03, 0.14);
      cyl(boat, "#664343", 0, 3, 0, 0.088, 5, 10);
      shape(
        boat,
        white,
        0,
        1,
        0,
        [
          [0.1, 0.1],
          [0.1, 4.6],
          [2.36, 0.1],
        ],
        0.07,
      );
      shape(
        boat,
        "#ff4765",
        0,
        1,
        0,
        [
          [-0.1, 0.1],
          [-0.1, 3.76],
          [-1.98, 0.1],
        ],
        0.07,
      );
      bake(boat);
    }
  } else if (map.id === 6) {
    for (let i = 0; i < 42; i++) {
      const a = i * 0.15,
        r = 20 + rand() * 9,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = rand() * 11 - 7;
      box(g, "#22205c", x, y - 6, z, 2, 12, 2);
      for (let j = 0; j < 5; j++)
        box(
          g,
          j % 2 ? "#38fad6" : "#ef49b3",
          x,
          y - j * 1.6,
          z,
          2.04,
          0.16,
          2.04,
        );
    }
  } else return false;
  bake(g);
  return true;
}
function scenery(parent, map) {
  if (setting(parent, map)) return;
  const rand = random(317);
  const g = group(parent);
  for (let i = 0; i < 20; i++) {
    const x = (i % 2 ? 1 : -1) * (22 + rand() * 37),
      z = 15 - rand() * (map.race ? map.goal + 28 : 84),
      y = rand() * 18 - 15;
    if (i % 3 === 0) {
      const c = [pink, "#1edbff", yellow][(i % 5) % 3];
      orb(g, c, x, y + 6, z, 2.5, 2.9, 2.5, true);
      cyl(g, c, x, y + 4.26, z, 2.25, 2.8, 16, 0.7);
      cyl(g, "#843e77", x, y + 1.82, z, 0.67, 0.8, 12, 0.46);
      for (let s of [-1, 1])
        cyl(g, "#964d77", x + s * 0.42, y + 2.56, z, 0.045, 1.4, 7);
      hoop(g, white, x, y + 6, z, 2.425, 0.16);
    } else if (context) {
      for (let j = 0; j < 6; j++)
        orb(
          g,
          "#ffffff",
          x + (rand() - 0.5) * 10,
          y - 6 + rand() * 3,
          z + rand() * 5,
          3.4 + rand() * 2,
          2.8 + rand() * 2,
          3.5,
          true,
        );
    }
  }
  bake(g);
}
export function course(map) {
  clear();
  scene.fog = new T.FogExp2(
    map.id === 1 ? "#ff865e" : map.id === 6 ? "#12093c" : "#abecff",
    map.id === 6 ? 0.009 : map.race ? 0.011 : 0.008,
  );
  if (map.rally) {
    if (context && quality) {
      scene.background = scene.environment = sky(map.night);
      scene.backgroundIntensity = 1.05;
    }
    scene.fog = new T.FogExp2(
      map.night ? "#633784" : "#ffbc8e",
      map.night ? 0.015 : 0.012,
    );
  }
  const tiles = map.rally
    ? []
    : map.floors.map((f, i) => platform(world, f, i, map));
  if (context && quality)
    for (const tile of tiles)
      tile.traverse((o) => {
        if (o.isMesh) o.receiveShadow = true;
      });
  const poles = map.poles.map((h) => pinwheel(world, h));
  const balls = map.balls.map((p) => {
    const g = group(world, p.x, 0.78, -p.z);
    orb(g, "#ff1460", 0, 0, 0, 0.94, 0.94, 0.94);
    hoop(g, yellow, 0, 0, 0, 0.89, 0.091);
    hoop(g, white, 0, 0, 0, 0.902, 0.051).rotation.x = 0;
    bake(g);
    return g;
  });
  const stars = map.pickups.map((p) =>
    medal(world, "#ffca00", p.x, 1, -p.z, 0.54),
  );
  map.pads.forEach((p) => (p.spring ? trampoline(world, p) : pad(world, p)));
  if (map.id === 13) candyPark(world, map);
  if (map.id < 8) scenery(world, map);
  const marker = group(world);
  shape(
    marker,
    "#251047",
    0,
    0,
    0,
    [
      [-0.34, 0.05],
      [0.34, 0.05],
      [0, -0.32],
    ],
    0.035,
    0.045,
  );
  shape(
    marker,
    "#fff832",
    0,
    0,
    0.075,
    [
      [-0.245, 0],
      [0.245, 0],
      [0, -0.244],
    ],
    0.035,
    0.016,
  );
  bake(marker);
  const spikes = map.spikes.map((h) => {
    const rack = group(world, h.x, 0, -h.z);
    box(world, "#ff501a", h.x, 0.025, -h.z, h.w, 0.055, 0.72, 0.022);
    const n = Math.ceil(h.w / 0.65);
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5 - n / 2) * h.w) / n;
      cyl(rack, "#ff3040", x, 0.53, 0, 0.063, 1.06, 8, 0.319);
      cyl(rack, "#fff3c1", x, 1.13, 0, 0.008, 0.41, 8, 0.117);
    }
    bake(rack);
    return rack;
  });
  const zone = group(world);
  if (map.id === 6) {
    hoop(zone, "#ffcf00", 0, 0.064, 0, 2.65, 0.092);
    hoop(zone, "#fffca1", 0, 0.044, 0, 2.38, 0.037);
    for (let i = 0; i < 12; i++)
      orb(
        zone,
        "#fff18a",
        Math.cos((i * Math.PI) / 6) * 2.65,
        0.25,
        Math.sin((i * Math.PI) / 6) * 2.65,
        0.12,
        0.22,
        0.12,
        true,
      );
    bake(zone);
  }
  const players = [],
    particles = [],
    cameras = [];
  for (let i = 0; i < 64; i++) {
    const o = box(world, "#fff", 0, 0, 0, 0.132, 0.132, 0.132);
    o.visible = false;
    particles.push(o);
  }
  arena = {
    custom: stageEffects(world, map, tiles),
    road: map.rally ? rallyScene(world, map, !!(context && quality)) : null,
    serial: 0,
    shake: 0,
    map,
    tiles,
    poles,
    balls,
    stars,
    marker,
    spikes,
    zone,
    players,
    particles,
    cameras,
    next: 0,
    frames: 0,
    elapsed: 0,
  };
}
const palettes = [
  ["#fff", "#b8ffff"],
  ["#ff33b2", "#ffefae"],
  ["#57fff6", "#5b6cff"],
  ["#ffe300", "#ff4100"],
  ["#ff00c1", "#44ff9d", "#8e33ff", "#ffe500"],
];
function update(s, dt) {
  const { map, tiles, poles, balls, stars, players, particles } = arena;
  if (!context) {
    arena.elapsed += dt;
    arena.frames++;
    if (arena.frames === 15 && arena.elapsed > 1.06)
      renderer.maxPixels = 310000;
  }
  const t = Math.max(0, s.t);
  arena.custom(s, t);
  arena.road?.(s, t, arena.local);
  arena.shake *= Math.exp(-dt * 17);
  for (const e of s.vfx) {
    if (e.n <= arena.serial) continue;
    arena.serial = e.n;
    const heavy = ["throw", "smack", "blast", "ko"].includes(e.kind);
    const tint = heavy ? [pink, yellow, white] : ["#6cffff", "#81feba", white];
    for (let j = 0; j < (heavy ? 17 : 7); j++) {
      const o = particles[arena.next++ % particles.length],
        a = j * 2.4,
        r = 2 + Math.random() * (heavy ? 8 : 3);
      o.visible = true;
      o.material = mat(tint[j % 3]);
      o.scale.setScalar(heavy ? 1.83 : 1.3);
      o.position.set(e.x, e.y, -e.z);
      o.userData.speed = [
        r * Math.sin(a),
        2 + Math.random() * 5,
        r * Math.cos(a),
      ];
    }
    if (
      !reducedMotion &&
      heavy &&
      arena.local.some((i) => i === e.actor || i === e.target)
    )
      arena.shake = 0.23;
  }
  arena.spikes.forEach((o, i) => {
    const height = spikeHeight(map.spikes[i], t);
    o.visible = height > 0.005;
    o.scale.y = Math.max(0.001, height / 1.34);
  });
  if (map.id === 7)
    tiles.forEach((o, i) => (o.position.x = floorX(map.floors[i], t)));
  if (map.id === 6) {
    const [x, z] = zoneAt(t);
    arena.zone.position.set(x, 0.018, -z);
    arena.zone.rotation.y = t;
  }
  if (!context && map.race) {
    const front = Math.max(
      ...s.players.filter((p) => !p.bot).map((p) => p.z),
      0,
    );
    tiles.forEach((obj, i) => {
      obj.visible = map.floors[i].z < front + 94;
    });
  }
  if (map.id === 4) tiles[0].scale.set(s.radius / 12.5, 1, s.radius / 12.5);
  if (map.id === 2)
    for (let [i, end] of Object.entries(s.tiles)) {
      const tile = tiles[i],
        remaining = end - t;
      tile.userData.top.material = mat(remaining > 0.4 ? "#ffac16" : "#ff375c");
      tile.position.y =
        remaining > 0 ? -0.023 * Math.sin(t * 45) : -18 * remaining ** 2;
      tile.visible = remaining > -0.8;
    }
  poles.forEach((o, i) => (o.rotation.y = angleOf(map.poles[i], t, map.id)));
  balls.forEach((o, i) => {
    o.position.x = ballX(map.balls[i], t);
    o.rotation.z = -o.position.x;
  });
  stars.forEach((o, i) => {
    const a = s.stars[i];
    o.visible = a.ready <= t;
    o.rotation.y = t * 2;
    o.position.set(a.x, 0.999 + 0.16 * Math.sin(t * 4 + i), -a.z);
  });
  for (let p of s.players) {
    const m = (players[p.id] ??= {
      ...chibi(world, p.skin, true, p.hat, !!context),
      shade: shadow(world, 0, 0.087, 0, 0.87, 0.88),
      pulse: hoop(world, "#fffc4f", 0, 0, 0, 1, 0.056),
      shield: hoop(world, "#ffdf00", 0, 0, 0, 0.839, 0.043),
    });
    if (context && quality && !m.lit) {
      scatter(m.g);
      m.lit = true;
    }
    m.g.visible = !p.out;
    m.shield.visible = !!p.shield && m.g.visible;
    m.shield.position.set(p.x, p.y + 0.93 + 0.29 * Math.sin(t * 5), -p.z);
    m.shield.rotation.z = 0.25 * Math.sin(t * 4);
    if (p.heat > 0) {
      const ring = (m.heat ??= hoop(world, "#ff6154", 0, 0, 0, 0.81, 0.046));
      ring.visible = m.g.visible;
      ring.material = mat(
        p.heat >= 70 ? "#ff194b" : p.heat >= 40 ? "#ff6e27" : "#ffb022",
      );
      ring.position.set(p.x, p.y + 0.1, -p.z);
      ring.scale.setScalar(0.85 + p.heat * 0.004 + 0.06 * Math.sin(t * 10));
    } else if (m.heat) m.heat.visible = false;
    // Never blend only the actor across a solid obstacle. All meshes share the same time.
    m.g.position.set(p.x, p.y, -p.z);
    m.pulse.visible = p.pulse > 0 && m.g.visible;
    if (m.pulse.visible) {
      m.pulse.position.set(p.x, p.y + 0.59, -p.z);
      m.pulse.scale.setScalar(0.56 + (1 - p.pulse / 0.26) * 2.61);
    }
    m.g.scale.setScalar(0.592);
    m.shade.position.set(m.g.position.x, 0.089, m.g.position.z);
    m.shade.visible = m.g.visible && p.y >= 0 && under(map, s, p.x, p.z) >= 0;
    m.pose(
      t + p.id,
      Math.min(1, Math.hypot(p.vx, p.vz) / 7),
      !p.ground,
      !!p.stun,
    );
    m.animate(p, t, dt);
    if (map.rally && !p.stun) {
      m.g.rotation.z -= p.vx * 0.017;
      m.g.rotation.x -= p.draft * 0.135;
    }
    if (
      !p.out &&
      !p.finish &&
      (p.burst ||
        p.boost ||
        (p.trail &&
          p.ground &&
          Math.hypot(p.vx, p.vz) > 5 &&
          Math.random() < 0.34))
    ) {
      const o = particles[arena.next++ % particles.length],
        list = palettes[p.trail];
      o.visible = true;
      o.material = mat(list[arena.next % list.length]);
      o.userData.speed = null;
      o.scale.setScalar(1.45);
      o.position.set(p.x + Math.random() - 0.5, p.y + 0.38, -p.z);
    }
  }
  for (let o of particles)
    if (o.visible) {
      o.scale.multiplyScalar(Math.exp(-dt * 5));
      const v = o.userData.speed;
      if (v) {
        o.position.x += dt * v[0];
        o.position.y += dt * v[1];
        o.position.z += dt * v[2];
        v[1] -= 18 * dt;
      } else o.position.y += dt * 1.2;
      o.rotation.x += dt * 8;
      if (o.scale.x < 0.19) o.visible = false;
    }
}
export function draw(time, dt, state, ids) {
  startSize();
  const w = innerWidth,
    h = innerHeight;
  if (!arena) {
    if (!hero) return;
    drawCast(w, h, time);
    return;
  }
  arena.local = ids;
  update(state, dt);
  const split = ids.length === 2,
    vertical = w / h >= 1;
  const W = split && vertical ? Math.floor(w / 2) : w,
    H = split && !vertical ? Math.floor(h / 2) : h;
  renderer.setScissorTest(true);
  ids.forEach((id, i) => {
    const mine = state.players[id];
    const p =
      mine.out || mine.finish
        ? state.players.find((q) => !q.bot && !q.out && !q.finish) ||
          state.players.find((q) => !q.out && !q.finish) ||
          mine
        : mine;
    const m = arena.players[p.id].g;
    let x = m.position.x,
      z = m.position.z,
      y = clamp(m.position.y, 0, 3);
    const race = arena.map.race || arena.map.rally;
    arena.marker.visible = m.visible && mine === p;
    arena.marker.position.set(
      x,
      m.position.y + 2.29 + 0.06 * Math.sin(time * 6),
      z,
    );
    arena.marker.rotation.x = race ? -0.4 : -0.77;
    camera.aspect = W / H;
    const intro = reducedMotion ? 0 : clamp((-state.t - 0.28) / 2.72, 0, 1);
    camera.fov =
      (race ? 59 : 55) +
      intro * 7 +
      (reducedMotion ? 0 : p.dive ? 5 : p.burst ? 3 : 0);
    const cam = (arena.cameras[i] ??= new T.Vector3(x, y, z));
    cam.lerp(new T.Vector3(x, y, z), Math.min(1, dt * 11));
    if (arena.map.rally) {
      camera.fov += 7;
      const range = W / H < 0.87 ? 11.2 : 8.5;
      const road = center(arena.map, p.z + 12);
      camera.position.set(
        cam.x * 0.9 + center(arena.map, p.z) * 0.1 + intro * 4,
        5.35 + intro * 4 + cam.y * 0.47,
        cam.z + range,
      );
      camera.lookAt(
        cam.x * 0.59 + road * 0.41,
        1.05 + cam.y * 0.29,
        cam.z - 7.8,
      );
    } else if (race) {
      camera.position.set(
        cam.x + intro * 3.6,
        intro * 4 + 5.05 + cam.y * 0.62,
        cam.z + (W / H < 0.85 ? 8.6 : 7.32),
      );
      camera.lookAt(cam.x, 0.74 + cam.y * 0.44, cam.z - 3.65);
    } else {
      const dist =
        (W / H < 0.9 ? 20 : 15.6) *
        (arena.map.id >= 8
          ? 1.38
          : arena.map.id === 6
            ? 1.42
            : arena.map.id === 5
              ? 1.24
              : 1);
      const follow =
        arena.map.id >= 8
          ? W / H < 0.85
            ? 0.69
            : 0.4
          : arena.map.id === 6
            ? 0.31
            : arena.map.id === 5
              ? 0.43
              : 0.78;
      camera.position.set(
        cam.x * follow + intro * 6,
        dist + intro * 4,
        cam.z * follow + dist * 0.68,
      );
      camera.lookAt(cam.x * follow, 0, cam.z * follow);
    }
    camera.position.x += Math.sin(time * 61) * arena.shake;
    camera.position.y += Math.sin(time * 47) * arena.shake;
    camera.updateProjectionMatrix();
    const left = vertical ? W * i : 0,
      bottom = vertical ? 0 : (ids.length - i - 1) * H;
    renderer.setViewport(left, bottom, W, H);
    renderer.setScissor(left, bottom, W, H);
    setSun?.(!!quality, cam.x, cam.z);
    if (
      context &&
      quality &&
      !reducedMotion &&
      blurEnabled &&
      !split &&
      (p.burst || p.boost || p.dive) &&
      !p.out
    ) {
      streak ??= speedPass(renderer);
      streak(
        scene,
        camera,
        Math.min(1, p.burst * 5 + p.boost * 0.61 + p.dive * 2),
      );
    } else renderer.render(scene, camera);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
}
