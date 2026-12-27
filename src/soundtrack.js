import { asset } from "./platform.js";
import { user } from "./profile.js";
const cache = new Map();
let silenced = false,
  cheering;
export function muteMusic(flag) {
  silenced = flag;
  if (flag) cheering?.stop();
  mix();
}
let ctx,
  bus,
  nowPlaying,
  requested = "lobby",
  generation = 0,
  ducked = false;
function getClip(name) {
  if (!cache.has(name)) {
    const file = fetch(asset("audio/" + name + ".mp3"))
      .then((r) => {
        if (!r.ok) throw Error("Missing game audio");
        return r.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .catch((err) => {
        cache.delete(name);
        throw err;
      });
    cache.set(name, file);
  }
  return cache.get(name);
}
export function mix(quiet = ducked) {
  ducked = quiet;
  if (!ctx) return;
  const v =
    user.sound && !silenced && !document.hidden
      ? user.music * (quiet ? 0.24 : 0.52)
      : 0;
  bus.gain.setTargetAtTime(v, ctx.currentTime, 0.044);
  if (v && nowPlaying?.name !== requested) track(requested);
}
export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = 0;
      bus.connect(ctx.destination);
      document.addEventListener("visibilitychange", () => mix());
      mix();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {}
}
export async function track(name) {
  requested = name;
  const ticket = ++generation;
  if (!ctx || !user.sound || !user.music || nowPlaying?.name === name) return;
  try {
    const clip = await getClip(name);
    if (ticket !== generation) return;
    const time = ctx.currentTime;
    if (nowPlaying) {
      nowPlaying.gain.gain.cancelScheduledValues(time);
      nowPlaying.gain.gain.setTargetAtTime(0, time, 0.16);
      nowPlaying.source.stop(time + 0.85);
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = clip;
    source.loop = true;
    source.connect(gain).connect(bus);
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(1, time + 0.42);
    source.start();
    nowPlaying = { source, gain, name };
  } catch {} // A missing asset must never stall a match.
}
export function tempo(fast) {
  if (nowPlaying)
    nowPlaying.source.playbackRate.setTargetAtTime(
      fast ? 1.08 : 1,
      ctx.currentTime,
      0.35,
    );
}
export async function cheer() {
  if (!ctx || silenced || !user.sound || !user.sfx) return;
  try {
    const clip = await getClip("cheer");
    if (silenced || !user.sound || !user.sfx || document.hidden) return;
    const src = ctx.createBufferSource(),
      vol = ctx.createGain();
    cheering = src;
    src.buffer = clip;
    vol.gain.value = 0.42;
    src.connect(vol).connect(ctx.destination);
    src.start();
  } catch {}
}
