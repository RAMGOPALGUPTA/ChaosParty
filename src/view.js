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
  plinth,
  lighting,
  mat,
} from "./art.js";
import { angleOf, ballX, random, under, clamp } from "./world.js";

const colors = ["#43b5ff", "#ff683a", "#9d68ff", "#2fcde4", "#00cba8"];
const inks = ["#3233b3", "#85184d", "#4d1aa1", "#5633bb", "#1747ae"];
const yellow = "#ffbd00",
  pink = "#ff1877",
  white = "#fffefa";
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
let world,
  hero,
  orbit = 0,
  arena,
  quality = 1,
  spin = false,
  drag = 0;
function clear() {
  if (world) discard(world);
  world = group(scene);
  arena = null;
  camera.clearViewOffset();
}
export function lobby(skin) {
  clear();
  scene.fog = null;
  plinth(world);
  hero = chibi(world, skin);
  orbit = -0.26;
}
canvas.onpointerdown = (e) => {
  if (!arena) {
    canvas.setPointerCapture(e.pointerId);
    spin = true;
    drag = e.clientX;
  }
};
canvas.onpointermove = (e) => {
  if (spin) {
    orbit += (e.clientX - drag) * 0.012;
    drag = e.clientX;
  }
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
function scenery(parent, map) {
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
    map.id === 1 ? "#ff865e" : "#abecff",
    map.race ? 0.021 : 0.014,
  );
  const tiles = map.floors.map((f, i) => platform(world, f, i, map));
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
  map.pads.forEach((p) => pad(world, p));
  scenery(world, map);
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
  const players = [],
    particles = [],
    cameras = [];
  for (let i = 0; i < 64; i++) {
    const o = box(world, "#fff", 0, 0, 0, 0.132, 0.132, 0.132);
    o.visible = false;
    particles.push(o);
  }
  arena = {
    map,
    tiles,
    poles,
    balls,
    stars,
    marker,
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
      ...chibi(world, p.skin, true),
      shade: shadow(world, 0, 0.087, 0, 0.87, 0.88),
      shield: hoop(world, "#ffdf00", 0, 0, 0, 0.839, 0.043),
    });
    m.g.visible = !p.out;
    m.shield.visible = !!p.shield && m.g.visible;
    m.shield.position.set(p.x, p.y + 0.93 + 0.29 * Math.sin(t * 5), -p.z);
    m.shield.rotation.z = 0.25 * Math.sin(t * 4);
    const k = Math.min(1, dt * 21);
    if (!m.started || Math.abs(m.g.position.z + p.z) > 5)
      m.g.position.set(p.x, p.y, -p.z);
    else m.g.position.lerp(new T.Vector3(p.x, p.y, -p.z), k);
    m.started = true;
    m.g.scale.setScalar(0.592);
    m.shade.position.set(m.g.position.x, 0.089, m.g.position.z);
    m.shade.visible = m.g.visible && p.y >= 0 && under(map, s, p.x, p.z) >= 0;
    let delta = Math.PI - p.dir - m.g.rotation.y;
    m.g.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * k;
    m.g.rotation.z = p.stun ? Math.sin(p.stun * 17) * 1.5 : 0;
    m.pose(
      t + p.id,
      Math.min(1, Math.hypot(p.vx, p.vz) / 7),
      !p.ground,
      !!p.stun,
    );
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
      o.scale.setScalar(1.45);
      o.position.set(p.x + Math.random() - 0.5, p.y + 0.38, -p.z);
    }
  }
  for (let o of particles)
    if (o.visible) {
      o.scale.multiplyScalar(Math.exp(-dt * 5));
      o.position.y += dt * 1.2;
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
    const mobile = w / h < 0.81;
    const ratio = Math.min(1, w / h / 1.34);
    camera.aspect = w / h;
    camera.fov = 27;
    const size = mobile ? Math.min(0.31, (w / h) * 0.68) : 0.556 * ratio;
    const dist = 2.99 / (2 * Math.tan((Math.PI * camera.fov) / 360) * size);
    camera.position.set(0, 1.31 + dist * 0.166, dist);
    camera.lookAt(0, 1.31, 0);
    camera.setViewOffset(
      w,
      h,
      (mobile ? 0 : -0.196) * w,
      (mobile ? 0.074 : 0.015) * h,
      w,
      h,
    );
    hero.g.rotation.y = orbit + 0.09 * Math.sin(time * 1.6);
    hero.pose(time, 0, false, false, true);
    renderer.render(scene, camera);
    return;
  }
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
        ? state.players.find((q) => !q.bot && !q.out && !q.finish) || mine
        : mine;
    const m = arena.players[p.id].g;
    let x = m.position.x,
      z = m.position.z,
      y = clamp(m.position.y, 0, 3);
    const race = arena.map.race;
    arena.marker.visible = m.visible && mine === p;
    arena.marker.position.set(
      x,
      m.position.y + 2.29 + 0.06 * Math.sin(time * 6),
      z,
    );
    arena.marker.rotation.x = race ? -0.4 : -0.77;
    camera.aspect = W / H;
    camera.fov = race ? 59 : 55;
    const cam = (arena.cameras[i] ??= new T.Vector3(x, y, z));
    cam.lerp(new T.Vector3(x, y, z), Math.min(1, dt * 11));
    if (race) {
      camera.position.set(
        cam.x,
        5.05 + cam.y * 0.62,
        cam.z + (W / H < 0.85 ? 8.6 : 7.32),
      );
      camera.lookAt(cam.x, 0.74 + cam.y * 0.44, cam.z - 3.65);
    } else {
      const dist = W / H < 0.9 ? 20 : 15.6;
      camera.position.set(cam.x * 0.78, dist, cam.z * 0.78 + dist * 0.68);
      camera.lookAt(cam.x * 0.78, 0, cam.z * 0.78);
    }
    camera.updateProjectionMatrix();
    const left = vertical ? W * i : 0,
      bottom = vertical ? 0 : (ids.length - i - 1) * H;
    renderer.setViewport(left, bottom, W, H);
    renderer.setScissor(left, bottom, W, H);
    renderer.render(scene, camera);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
}
