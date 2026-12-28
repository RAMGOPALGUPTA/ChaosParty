import * as T from "three";
import { hash } from "./rally.js";

// Tileable, five-octave value noise shared by asphalt, sand and the sky.
export function grain(seed, u, v, cells) {
  const a = u * cells,
    b = v * cells,
    i = Math.floor(a),
    j = Math.floor(b);
  const ease = (x) => x * x * (3 - 2 * x),
    x = ease(a - i),
    y = ease(b - j);
  const at = (k, l) =>
    hash(
      seed,
      (((k % cells) + cells) % cells) + (((l % cells) + cells) % cells) * cells,
    );
  return (
    (at(i, j) * (1 - x) + at(i + 1, j) * x) * (1 - y) +
    (at(i, j + 1) * (1 - x) + at(i + 1, j + 1) * x) * y
  );
}
function detail(seed, u, v) {
  return (
    grain(seed, u, v, 4) * 0.36 +
    grain(seed + 2, u, v, 8) * 0.24 +
    grain(seed + 5, u, v, 16) * 0.17 +
    grain(seed + 8, u, v, 32) * 0.13 +
    grain(seed + 12, u, v, 64) * 0.1
  );
}
const finishes = new Map(),
  skies = new Map();
export function surface(night, rock = false, hd = true) {
  const key = [night, rock, hd].join();
  if (finishes.has(key)) return finishes.get(key);
  const color = rock
    ? night
      ? "#5737a3"
      : "#fc8251"
    : night
      ? "#384387"
      : "#7573a1";
  if (!hd) {
    const flat = new T.MeshPhongMaterial({ color, shininess: 12 });
    finishes.set(key, flat);
    return flat;
  }
  const n = 128,
    base = new Uint8Array(n * n * 4),
    rough = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        u = x / n,
        v = y / n;
      const v0 = detail(13615, u, v),
        speckle = hash(66, i);
      const value = Math.floor(145 + v0 * 76 + speckle * 33);
      const r = Math.floor(
        (rock ? 131 : night ? 28 : 65) + v0 * 89 + 28 * speckle,
      );
      base.set([value, value, value, 255], i * 4);
      rough.set([r, r, r, 255], i * 4);
    }
  const texture = (data) => {
    const t = new T.DataTexture(data, n, n, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.generateMipmaps = true;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const map = texture(base),
    roughnessMap = texture(rough);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap: roughnessMap,
    bumpScale: rock ? 0.06 : 0.018,
    color,
    metalness: night && !rock ? 0.35 : 0.04,
    roughness: 1,
    envMapIntensity: 0.38,
  });
  finishes.set(key, mat);
  return mat;
}
export function sky(night) {
  if (skies.has(night)) return skies.get(night);
  const w = 512,
    h = 256,
    pixels = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const altitude = (y / h - 0.5) * Math.PI,
      elev = Math.sin(altitude);
    for (let x = 0; x < w; x++) {
      const u = x / w,
        theta = (u - 0.5) * Math.PI * 2;
      const cosine =
        Math.cos(altitude) * Math.cos(theta + 1.26) * Math.cos(0.23) +
        elev * Math.sin(0.23);
      const sun =
        14 * Math.pow(Math.max(0, cosine), 3400) +
        1.7 * Math.pow(Math.max(0, cosine), 28);
      const mist = Math.exp(-Math.abs(elev) * 4.8);
      const cloud =
        Math.max(0, (detail(731, u, altitude * 0.96) - 0.49) * 2.4) *
        Math.min(1, Math.max(0, elev * 6));
      const stars =
        night && elev > 0.035 && hash(81, y * w + x) > 0.994 ? 0.75 : 0;
      const top = night ? [0.018, 0.007, 0.087] : [0.018, 0.182, 0.77];
      const horizon = night ? [0.78, 0.115, 0.58] : [1.1, 0.68, 0.29];
      for (let c = 0; c < 3; c++) {
        const glow = sun * (night ? [0.19, 0.5, 0.69] : [1, 0.65, 0.31])[c];
        const light =
          top[c] * (1 - mist) +
          horizon[c] * mist +
          cloud * (night ? 0.088 : 0.61) +
          glow +
          stars;
        pixels[(y * w + x) * 4 + c] = T.DataUtils.toHalfFloat(light);
      }
      pixels[(y * w + x) * 4 + 3] = T.DataUtils.toHalfFloat(1);
    }
  }
  const t = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.LinearSRGBColorSpace;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  skies.set(night, t);
  return t;
}

// A cheap wrap and back-scatter term for the toy-like pilot shells. Keep
// the light in view space and leave the stock fog and output transforms intact.
const shells = new WeakMap();
export function scatter(g) {
  g.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshPhongMaterial) return;
    const base = o.material;
    if (!shells.has(base)) {
      const m = base.clone();
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
         vec3 keyDir=normalize(mat3(viewMatrix)*vec3(-.52,.8,-.46));
         float wrap=max(0.,(dot(normal,keyDir)+.44)/1.44);
         float transmission=pow(max(0.,dot(-keyDir,normalize(vViewPosition))),2.);
         float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.);
         outgoingLight+=diffuseColor.rgb*vec3(1.,.54,.34)*(.19*wrap+.68*transmission*rim);
         outgoingLight += rim * vec3(.19,.052,.26);
         #include <opaque_fragment>
       `,
        );
      };
      shells.set(base, m);
    }
    o.material = shells.get(base);
    o.castShadow = true;
  });
}

export function shadows(renderer, scene) {
  const key = scene.children.find((o) => o.isDirectionalLight);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -18,
    right: 18,
    top: 18,
    bottom: -18,
    near: 1,
    far: 84,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00045;
  key.shadow.normalBias = 0.035;
  scene.add(key.target);
  return (enable, x = 0, z = 0) => {
    renderer.shadowMap.enabled = key.castShadow = enable;
    key.position.set(x - 14, 24, z + 13.71);
    key.target.position.set(x, 0, z);
  };
}

// During boosts only. Blend six samples along the projected forward velocity,
// leaving the centre and the DOM HUD sharp.
export function speedPass(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const quad = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const uniforms = { frame: { value: target.texture }, strength: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 pos;void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D frame;uniform float strength;varying vec2 pos;
 void main(){
   vec2 dir=pos-vec2(.5,.52);
   vec2 stepUV=dir*smoothstep(.16,.7,length(dir))*strength*.014;
   vec4 c=texture2D(frame,pos)*2.;
   for(int i=1;i<6;i++)c+=texture2D(frame,pos-stepUV*float(i));
   gl_FragColor=c/7.;
   #include <colorspace_fragment>
 }`,
  });
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return (scene, camera, amount) => {
    target.setSize(renderer.domElement.width, renderer.domElement.height);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    uniforms.strength.value = amount;
    renderer.render(quad, cam);
  };
}
