const held = new Set(),
  edge = new Set();
const touch = document.querySelector("#touch");
const stick = { x: 0, z: 0 };
export function clearInputs() {
  held.clear();
  edge.clear();
  stick.x = stick.z = 0;
}
export function controls(isRunning, pause) {
  window.addEventListener("keydown", (e) => {
    if (!isRunning()) return;
    if (e.code === "Escape" || e.code === "KeyP") {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    if (
      [
        "Space",
        "ArrowDown",
        "ArrowUp",
        "ArrowLeft",
        "ArrowRight",
        "Enter",
      ].includes(e.code)
    )
      e.preventDefault();
    if (!e.repeat) edge.add(e.code);
    held.add(e.code);
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  window.addEventListener("blur", clearInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInputs();
      if (isRunning()) pause();
    }
  });
}
export function setupTouch(show, fight = false) {
  touch.hidden = !show;
  if (!show) return;
  touch.innerHTML =
    '<div id="joy"><span></span></div><button id="dash">Dash</button><button id="jump">Jump</button>';
  if (fight) {
    const punch = document.createElement("button");
    punch.id = "punch";
    punch.textContent = "Punch";
    punch.onpointerdown = () => edge.add("KeyF");
    const grab = document.createElement("button");
    grab.id = "grab";
    grab.textContent = "Grab";
    grab.onpointerdown = () => edge.add("KeyG");
    touch.append(punch, grab);
  }
  const joy = touch.firstElementChild;
  let owner = null;
  function move(e) {
    if (owner !== e.pointerId) return;
    const r = joy.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = r.top + r.height / 2 - e.clientY,
      s = Math.max(r.width * 0.32, Math.hypot(x, z));
    stick.x = x / s;
    stick.z = z / s;
    joy.firstElementChild.style.transform =
      "translate(" + stick.x * 65 + "%," + -stick.z * 65 + "%)";
  }
  joy.onpointerdown = (e) => {
    owner = e.pointerId;
    joy.setPointerCapture(owner);
    move(e);
  };
  joy.onpointermove = move;
  joy.onlostpointercapture = () => {
    owner = null;
    stick.x = stick.z = 0;
    joy.firstElementChild.style.transform = "";
  };
  touch.querySelector("#dash").onpointerdown = () => edge.add("ShiftLeft");
  touch.querySelector("#jump").onpointerdown = () => edge.add("Space");
}
const pads = [{}, {}];
export function sample(two) {
  const keys = (...names) => Number(names.some((k) => held.has(k)));
  const tap = (...names) => names.some((k) => edge.has(k));
  const a = {
    x: keys("KeyD") - keys("KeyA") + stick.x,
    z: keys("KeyW") - keys("KeyS") + stick.z,
    jump: tap("Space"),
    dash: tap("ShiftLeft", "KeyE"),
    punch: tap("KeyF"),
    grab: tap("KeyG"),
    dive: tap("KeyQ"),
  };
  const b = {
    x: keys("ArrowRight") - keys("ArrowLeft"),
    z: keys("ArrowUp") - keys("ArrowDown"),
    jump: tap("Enter", "NumpadEnter"),
    dash: tap("ShiftRight", "Slash"),
    punch: tap("Period"),
    grab: tap("Comma"),
    dive: tap("Semicolon"),
  };
  if (!two) {
    a.x += b.x;
    a.z += b.z;
    a.jump ||= b.jump;
    a.dash ||= b.dash;
    a.punch ||= b.punch;
    a.grab ||= b.grab;
    a.dive ||= b.dive;
  }
  const inputs = two ? [a, b] : [a];
  let gamepads;
  try {
    gamepads = navigator.getGamepads?.();
  } catch {}
  inputs.forEach((v, i) => {
    const gp = gamepads?.[i];
    if (!gp) return;
    const [x, z] = gp.axes;
    if (Math.hypot(x, z) > 0.21) {
      v.x = x;
      v.z = -z;
    }
    const j = gp.buttons[0]?.pressed,
      d = gp.buttons[1]?.pressed;
    v.jump ||= j && !pads[i].j;
    v.dash ||= d && !pads[i].d;
    const f = gp.buttons[2]?.pressed;
    v.punch ||= f && !pads[i].f;
    const g = gp.buttons[3]?.pressed,
      q = gp.buttons[4]?.pressed;
    v.grab ||= g && !pads[i].g;
    v.dive ||= q && !pads[i].q;
    pads[i] = { j, d, f, g, q };
  });
  edge.clear();
  return inputs;
}
let locked = false,
  out;
export function muteEffects(flag) {
  locked = flag;
  if (out) out.gain.value = flag ? 0 : 1;
}
let audio,
  enabled = true;
export function sound(on) {
  enabled = on;
}
export function effect(
  from = 480,
  to = 710,
  len = 0.085,
  vol = 0.1,
  type = "sine",
) {
  if (!enabled || locked || document.hidden) return;
  try {
    if (!audio) {
      audio = new AudioContext();
      out = audio.createGain();
      out.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain(),
      now = audio.currentTime;
    o.type = type;
    o.connect(g);
    g.connect(out);
    o.frequency.setValueAtTime(from, now);
    o.frequency.exponentialRampToValueAtTime(to, now + len);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    o.start();
    o.stop(now + len);
  } catch {}
}

// Short percussive bursts are synthesized at contact time to avoid playback latency.
let noise;
export function contact(kind, pan = 0) {
  if (!enabled || locked || document.hidden) return;
  const heavy = kind === "blast" || kind === "ko";
  const length = heavy ? 0.28 : kind === "dive" ? 0.21 : 0.12;
  effect(
    heavy ? 142 : kind === "grab" ? 340 : 240,
    heavy ? 33 : kind === "escape" ? 680 : 63,
    length,
    0.11,
    "triangle",
  );
  if (!audio) return;
  try {
    if (!noise) {
      noise = audio.createBuffer(
        1,
        Math.ceil(audio.sampleRate * 0.4),
        audio.sampleRate,
      );
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = 2 * Math.random() - 1;
    }
    const o = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      volume = audio.createGain(),
      side = audio.createStereoPanner();
    o.buffer = noise;
    side.pan.value = Math.min(1, Math.max(-1, pan));
    filter.type = "bandpass";
    filter.frequency.value = heavy ? 370 : kind === "dive" ? 1700 : 980;
    const now = audio.currentTime;
    filter.frequency.exponentialRampToValueAtTime(
      heavy ? 96 : 270,
      now + length,
    );
    volume.gain.value = heavy ? 0.72 : 0.34;
    volume.gain.exponentialRampToValueAtTime(0.001, now + length);
    o.connect(filter).connect(volume).connect(side).connect(out);
    o.start(now);
    o.stop(now + length);
  } catch {}
}
