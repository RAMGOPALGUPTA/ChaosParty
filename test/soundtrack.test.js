import test from "node:test";
import assert from "node:assert/strict";
import { user } from "../src/profile.js";
import { unlock, track, mix, tempo, cheer } from "../src/soundtrack.js";

test("soundtrack waits for user input, switches loops, ducks, mutes and reuses decoded tracks", async (t) => {
  const saved = {
    fetch: globalThis.fetch,
    AudioContext: globalThis.AudioContext,
    document: globalThis.document,
  };
  const prefs = { sound: user.sound, sfx: user.sfx, music: user.music };
  t.after(() => {
    Object.assign(globalThis, saved);
    Object.assign(user, prefs);
  });
  Object.assign(user, { sound: true, sfx: true, music: 0.5 });
  const fetched = [],
    started = [],
    gains = [];
  const param = () => ({
    value: 0,
    setTargetAtTime(v) {
      this.value = v;
    },
    cancelScheduledValues() {},
    linearRampToValueAtTime(v) {
      this.value = v;
    },
  });
  const connect = (target) => target;
  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.fetch = async (path) => {
    fetched.push(path);
    return { ok: true, arrayBuffer: async () => path };
  };
  globalThis.AudioContext = class {
    currentTime = 0;
    createGain() {
      const gain = param();
      gains.push(gain);
      return { gain, connect };
    }
    decodeAudioData(data) {
      return data;
    }
    createBufferSource() {
      return {
        connect,
        playbackRate: param(),
        start() {
          started.push(this);
        },
        stop() {
          this.stopped = true;
        },
      };
    }
  };
  await track("lobby");
  assert.equal(fetched.length, 0);
  unlock();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(started.length, 1);
  assert.ok(started[0].loop);
  await Promise.all([track("arena"), track("rally")]);
  assert.equal(started.length, 2);
  assert.ok(started[0].stopped);
  assert.equal(started.at(-1).buffer, "/audio/rally.mp3");
  tempo(true);
  assert.equal(started.at(-1).playbackRate.value, 1.08);
  const loud = gains[0].value;
  mix(true);
  assert.ok(gains[0].value > 0 && gains[0].value < loud);
  user.sound = false;
  mix();
  await cheer();
  assert.equal(gains[0].value, 0);
  assert.equal(started.length, 2);
  user.sound = true;
  mix(false);
  await track("arena");
  assert.equal(started.at(-1).buffer, "/audio/arena.mp3");
  await cheer();
  assert.equal(started.at(-1).buffer, "/audio/cheer.mp3");
  await track("lobby");
  assert.equal(fetched.length, 4);
});
