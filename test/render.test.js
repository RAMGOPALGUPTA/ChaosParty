// Exercise the real CPU renderer with a memory-backed pixel buffer.
// No browser, WebGL context or native canvas dependency is required.
import test from "node:test";
import assert from "node:assert/strict";
import { modes, newMatch } from "../src/world.js";
test("every map and all hats draw nonempty frames without WebGL", async () => {
  let frame;
  const canvas = () => ({
    width: 0,
    height: 0,
    getContext(kind) {
      if (kind !== "2d") return null;
      return {
        createRadialGradient() {
          return { addColorStop() {} };
        },
        fillRect() {},
        clearRect() {},
        drawImage() {},
        createImageData(w, h) {
          return { data: new Uint8ClampedArray(4 * w * h) };
        },
        putImageData(img) {
          frame = img.data;
        },
      };
    },
  });
  const surface = canvas();
  Object.assign(globalThis, {
    innerWidth: 320,
    innerHeight: 180,
    devicePixelRatio: 1,
    document: { querySelector: () => surface, createElement: canvas },
  });
  const { course, lobby, draw } = await import("../src/view.js");
  function paint(state, ids) {
    frame = undefined;
    draw(1, 0.016, state, ids);
    assert.ok(frame?.some((n) => n > 0));
  }
  for (let hat = 0; hat <= 3; hat++) {
    lobby(hat, hat);
    paint();
  }
  for (let id = 0; id < modes.length; id++) {
    const game = newMatch(
      id,
      45,
      [
        { hat: 1, skin: 2 },
        { hat: 2, skin: 0 },
      ],
      4,
    );
    course(game.map);
    paint(game.state, [0]);
    game.state.t = 6;
    if (id === 11) game.state.ghost = { x: 0, z: 3, y: 0.4, time: 140 };
    paint(game.state, [0, 1]);
  }
});
