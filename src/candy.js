import { group, cyl, hoop, orb, box, bake, medal } from "./art.js";
const pink = "#ff208c",
  lime = "#cfff35",
  plum = "#7f29c7",
  cream = "#fff7d7",
  mint = "#26eeed",
  lemon = "#ffbc17";
const flavors = [pink, lemon, mint, plum];
export function frosted(g, f, i) {
  const { w, d } = f;
  box(g, "#ff773a", 0, -0.87, 0, w - 0.25, 1.26, d - 0.3, 0.38, 1);
  box(g, cream, 0, -0.94, 0, w - 0.19, 0.29, d - 0.19, 0.13, 1);
  box(g, flavors[i % 4], 0, -0.253, 0, w, 0.49, d, 0.23, 2);
  for (let j = 0; j < 6; j++) {
    box(
      g,
      [lemon, "#ff56af", "#41deee"][i % 3],
      0,
      -0.046,
      -d / 2 + (d * (j + 0.5)) / 6,
      w - 1.14,
      0.092,
      d / 6 - 0.054,
      0.036,
      1,
    );
    for (let side of [-1, 1]) {
      const x = side * (w / 2 - 0.29);
      box(
        g,
        j % 2 ? pink : cream,
        x,
        -0.12,
        -d / 2 + (d * (j + 0.5)) / 6,
        0.58,
        0.24,
        d / 6,
        0.082,
        1,
      );
      orb(
        g,
        flavors[i % 4],
        x,
        -0.22,
        -d / 2 + (d * (j + 0.6)) / 6,
        0.34,
        0.63,
        0.54,
        true,
      );
    }
  }
  if (i === 0 || f.kind === "goal") {
    for (let j = -8; j <= 8; j++)
      for (let k = 0; k < 2; k++)
        box(g, (j + k) % 2 ? cream : plum, j, 0.016, 1 - k, 1, 0.025, 1);
    if (i) {
      for (let s of [-1, 1]) cyl(g, pink, 7 * s, 1.465, 0, 0.59, 2.93, 18);
      for (let j = 0; j <= 16; j++) {
        const a = (j / 16) * Math.PI;
        box(
          g,
          flavors[j % 4],
          Math.cos(a) * 7,
          3 + Math.sin(a) * 5,
          0,
          1.246,
          1.64,
          1.21,
          0.36,
          2,
        ).rotation.z = a;
      }
      medal(g, lemon, 0, 8, 0.85, 1.48);
    }
  }
  bake(g);
  return g;
}
export function trampoline(root, p) {
  const g = group(root, p.x, 0.04, -p.z);
  cyl(g, plum, 0, 0, 0, 2.27, 0.16, 32);
  hoop(g, cream, 0, 0.088, 0, 2.12, 0.13);
  cyl(g, mint, 0, 0.096, 0, 2, 0.064, 32);
  hoop(g, "#0875ce", 0, 0.149, 0, 1.56, 0.076);
  for (const sign of [-1, 1])
    for (let j = 0; j < 2; j++)
      box(
        g,
        j ? lemon : cream,
        sign * 0.455,
        0.158,
        (j - 0.5) * 0.702,
        1.13,
        0.045,
        0.327,
      ).rotation.y = -sign * 0.51;
  bake(g);
}
export function candyPark(root, map) {
  const g = group(root);
  for (let i = 0; i < map.floors.length; i++) {
    const f = map.floors[i];
    for (let side of [-1, 1]) {
      const x = f.x + side * (f.w / 2 + 4 + (i % 3)),
        z = -f.z - 3 * side,
        y = 2.7 + Math.cos(i * 2 + side) * 1.7;
      cyl(g, cream, x, y - 5.1, z, 0.19, 10.5, 9);
      cyl(g, flavors[(i + 2 + side) % 4], x, y, z, 2.1, 0.85, 24).rotation.x =
        Math.PI / 2;
      for (let j = 0; j < 14; j++) {
        const angle = (j * Math.PI) / 7;
        box(
          g,
          j % 2 ? pink : cream,
          x + Math.cos(angle) * 1.45,
          y + Math.sin(angle) * 1.45,
          z + 0.437,
          1.19,
          0.535,
          0.11,
          0.043,
          1,
        ).rotation.z = angle - 0.37;
      }
      orb(g, lemon, x, y, z + 0.44, 0.78, 0.78, 0.23, true);
      for (let j = 0; j < 2; j++)
        orb(
          g,
          flavors[(i + 1 + j) % 4],
          x + side * (7 + j * 4),
          -4,
          z - j * 8,
          4,
          7 + ((i + j) % 6),
          4,
          true,
        );
    }
  }
  bake(g);
}
