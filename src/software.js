// Fallback for browsers where GPU access is disabled. Rasterizes the very same
// Three.js meshes with a depth buffer and per-vertex lighting on Canvas 2D.
import { Matrix4, Matrix3 } from "three";
const mv = new Matrix4(),
  mvp = new Matrix4(),
  normal = new Matrix3();
const srgb = Float32Array.from({ length: 2049 }, (_, i) =>
  Math.min(
    255,
    i <= 3
      ? (255 * 12.92 * i) / 1024
      : 255 * (1.055 * Math.pow(i / 1024, 1 / 2.4) - 0.055),
  ),
);
const lin = (v) => srgb[Math.min(2048, Math.max(0, (v * 1024) | 0))];
// Merged rigid meshes repeat the same vertices for adjacent triangles.
// Cache an indexed copy so that each unique normal/position/color is lit once.
const packed = new WeakMap();
function pack(geo) {
  if (geo.index || geo.attributes.position.count < 100) return geo;
  const old = packed.get(geo);
  if (old) return old;
  const { position, normal, color } = geo.attributes;
  const p = position.array,
    n = normal.array,
    c = color?.array;
  const P = new Float32Array(p.length),
    N = new Float32Array(p.length),
    C = c && new Float32Array(c.length);
  const ids = new Uint32Array(position.count),
    seen = new Map();
  const bits = new Uint32Array(p.buffer, p.byteOffset, p.length);
  let size = 0;
  for (let i = 0; i < p.length; i += 3) {
    const key =
      Math.imul(bits[i], 16807) ^
      Math.imul(bits[i + 1], 48271) ^
      bits[i + 2] ^
      ((n[i] * 77777 + n[i + 1] * 123456 + n[i + 2] * 21111) | 0);
    let j = seen.get(key);
    if (
      j === undefined ||
      P[j] !== p[i] ||
      P[j + 1] !== p[i + 1] ||
      P[j + 2] !== p[i + 2] ||
      N[j] !== n[i] ||
      N[j + 1] !== n[i + 1] ||
      N[j + 2] !== n[i + 2] ||
      (c && (C[j] !== c[i] || C[j + 1] !== c[i + 1] || C[j + 2] !== c[i + 2]))
    ) {
      j = size;
      size += 3;
      seen.set(key, j);
      for (let k = 0; k < 3; k++) {
        P[j + k] = p[i + k];
        N[j + k] = n[i + k];
        if (c) C[j + k] = c[i + k];
      }
    }
    ids[i / 3] = j / 3;
  }
  const copy = {
    attributes: {
      position: { array: P.subarray(0, size) },
      normal: { array: N.subarray(0, size) },
      color: c ? { array: C.subarray(0, size) } : null,
    },
    index: { array: ids },
  };
  packed.set(geo, copy);
  return copy;
}
export class Software {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ratio = 1;
    this.maxPixels = 530000;
    this.v = new Float32Array(0);
    this.tmp = document.createElement("canvas");
    this.buf = this.tmp.getContext("2d");
  }
  setClearColor() {}
  setScissorTest() {}
  setScissor() {}
  setPixelRatio(v) {
    this.ratio = v;
  }
  setSize(w, h) {
    this.canvas.width = w * this.ratio;
    this.canvas.height = h * this.ratio;
    this.setViewport(0, 0, w, h);
  }
  setViewport(x, y, w, h) {
    this.rect = [x, innerHeight - y - h, w, h];
  }
  render(scene, camera) {
    const [x, y, w, h] = this.rect;
    const play = !!scene.fog;
    const r = Math.min(
      this.ratio,
      Math.sqrt((play ? this.maxPixels : 1650000) / (w * h)),
    );
    const W = Math.ceil(w * r),
      H = Math.ceil(h * r);
    if (this.tmp.width !== W || this.tmp.height !== H) {
      this.tmp.width = W;
      this.tmp.height = H;
      this.img = this.buf.createImageData(W, H);
      this.data = new Uint32Array(this.img.data.buffer);
      this.depth = new Float32Array(W * H);
    }
    this.W = W;
    this.H = H;
    this.depth.fill(0);
    this.data.fill(0);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const alpha = [];
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      if (o.material.transparent) alpha.push(o);
      else this.renderMesh(o, camera, scene.fog);
    });
    for (let o of alpha) this.renderMesh(o, camera, null);
    this.buf.putImageData(this.img, 0, 0);
    this.ctx.clearRect(
      x * this.ratio,
      y * this.ratio,
      w * this.ratio,
      h * this.ratio,
    );
    this.ctx.drawImage(
      this.tmp,
      x * this.ratio,
      y * this.ratio,
      w * this.ratio,
      h * this.ratio,
    );
  }
  renderMesh(o, cam, fog) {
    const geo = o.geometry;
    mv.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const sp = geo.boundingSphere,
      radius = sp.radius * o.matrixWorld.getMaxScaleOnAxis();
    const M = mv.elements,
      P = cam.projectionMatrix.elements,
      C = sp.center;
    const cz = -(C.x * M[2] + C.y * M[6] + C.z * M[10] + M[14]);
    if (cz + radius < 0.05 || cz - radius > (fog ? 78 : 220)) return;
    if (
      fog &&
      Math.abs(C.x * M[1] + C.y * M[5] + C.z * M[9] + M[13]) - radius >
        (cz + radius) / P[5]
    )
      return;
    if (
      fog &&
      Math.abs(C.x * M[0] + C.y * M[4] + C.z * M[8] + M[12]) - radius >
        (cz + radius) / P[0]
    )
      return;
    const indexed = pack(geo),
      attr = indexed.attributes,
      pos = attr.position.array,
      norm = attr.normal.array,
      col = attr.color?.array,
      mat = o.material;
    const e = mvp.multiplyMatrices(cam.projectionMatrix, mv).elements;
    const a = normal.getNormalMatrix(o.matrixWorld).elements;
    if (this.v.length < pos.length * 2)
      this.v = new Float32Array(pos.length * 2);
    const v = this.v,
      W = this.W,
      H = this.H,
      alpha = mat.transparent,
      ghost = alpha && !mat.map;
    const fc = fog?.color;
    const cr = mat.color.r,
      cg = mat.color.g,
      cb = mat.color.b;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 6) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2],
        d = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      v[j] = (1 + (e[0] * x + e[4] * y + e[8] * z + e[12]) * d) * W * 0.5;
      v[j + 1] = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * d) * H * 0.5;
      v[j + 2] = d;
      if (alpha) {
        v[j + 3] = x;
        v[j + 4] = y;
        continue;
      }
      let R = col ? col[i] : cr,
        G = col ? col[i + 1] : cg,
        B = col ? col[i + 2] : cb;
      if (!mat.isMeshBasicMaterial) {
        const u = norm[i],
          b = norm[i + 1],
          c = norm[i + 2];
        let nx = a[0] * u + a[3] * b + a[6] * c,
          ny = a[1] * u + a[4] * b + a[7] * c,
          nz = a[2] * u + a[5] * b + a[8] * c;
        let l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= l;
        ny *= l;
        nz *= l;
        let key = Math.max(0, -0.49 * nx + 0.755 * ny + 0.433 * nz),
          rim = Math.max(0, 0.4 * nx + 0.49 * ny - 0.77 * nz);
        let spec = Math.max(0, -0.359 * nx + 0.595 * ny + 0.719 * nz);
        spec *= spec;
        spec *= spec;
        spec *= spec;
        spec *= spec;
        spec *= spec;
        const glow = 0.16 * spec + 0.29 * rim * rim * rim * rim;
        const ambient = 0.45 + ny * 0.16;
        R = R * (ambient + 0.86 * key + 0.46 * rim) + glow;
        G =
          G * (ambient + 0.78 * key + 0.4 * rim + Math.max(nx, 0) * 0.19) +
          glow;
        B =
          B * (0.72 + 0.61 * key + 0.45 * rim + Math.max(nx, 0) * 0.29) + glow;
      }
      if (fog) {
        const f = Math.min(0.965, (fog.density / d) ** 2);
        R += (fc.r - R) * f;
        G += (fc.g - G) * f;
        B += (fc.b - B) * f;
      }
      v[j + 3] = lin(R);
      v[j + 4] = lin(G);
      v[j + 5] = lin(B);
    }
    const idx = indexed.index?.array,
      count = idx ? idx.length : pos.length / 3;
    const depth = this.depth,
      data = this.data;
    for (let i = 0; i < count; i += 3) {
      const A = idx ? idx[i] * 6 : i * 6,
        B = idx ? idx[i + 1] * 6 : A + 6,
        C = idx ? idx[i + 2] * 6 : A + 12;
      const ax = v[A],
        ay = v[A + 1],
        bx = v[B],
        by = v[B + 1],
        cx = v[C],
        cy = v[C + 1];
      const dx = bx - ax,
        dy = by - ay,
        ex = cx - ax,
        ey = cy - ay,
        det = dx * ey - ex * dy;
      if (det >= -0.002 || v[A + 2] <= 0 || v[B + 2] <= 0 || v[C + 2] <= 0)
        continue;
      const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        right = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
      const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        bottom = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
      if (left > right || top > bottom) continue;
      const ux = ey / det,
        vx = -dy / det,
        uy = -ex / det,
        vy = dx / det;
      for (let y = top; y <= bottom; y++) {
        let s = ux * (left - ax) + uy * (y - ay),
          t = vx * (left - ax) + vy * (y - ay),
          p = y * W + left;
        for (let x = left; x <= right; x++, p++, s += ux, t += vx) {
          const k = 1 - s - t;
          if (s < -0.00001 || t < -0.00001 || k < -0.00001) continue;
          const z = k * v[A + 2] + s * v[B + 2] + t * v[C + 2];
          if (z <= depth[p]) continue;
          let red = k * v[A + 3] + s * v[B + 3] + t * v[C + 3],
            green = k * v[A + 4] + s * v[B + 4] + t * v[C + 4],
            blue = k * v[A + 5] + s * v[B + 5] + t * v[C + 5];
          if (ghost) {
            const q = data[p];
            red = (q & 255) * 0.52 + 43;
            green = ((q >> 8) & 255) * 0.52 + 120;
            blue = ((q >> 16) & 255) * 0.52 + 122;
          } else if (alpha) {
            const f =
                1 - 0.52 * Math.max(0, 1 - red * red - green * green) ** 2,
              q = data[p];
            if ((q >>> 24) < 255) {
              // Cast members overlap. Keep the darker soft shadow without turning
              // an existing translucent pixel into an opaque patch.
              const amount = Math.round((1 - f) * 235);
              if (amount > (q >>> 24)) data[p] = (amount << 24) | 0x551024;
              continue;
            }
            red = (q & 255) * f;
            green = ((q >> 8) & 255) * f;
            blue = ((q >> 16) & 255) * (0.24 + 0.76 * f);
          } else depth[p] = z;
          data[p] = 0xff000000 | red | (green << 8) | (blue << 16);
        }
      }
    }
  }
}
