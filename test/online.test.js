import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
async function setup(t) {
  const server = createGameServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  const clients = [];
  t.after(() => {
    clients.forEach((ws) => ws.terminate());
    server.close();
  });
  async function client() {
    const ws = new WebSocket("ws://127.0.0.1:" + port + "/game");
    clients.push(ws);
    const messages = [];
    ws.on("message", (v) => messages.push(JSON.parse(v.toString())));
    await once(ws, "open");
    return {
      ws,
      send: (m) => ws.send(JSON.stringify(m)),
      async get(type, check = () => true, timeout = 9000) {
        const until = Date.now() + timeout;
        while (Date.now() < until) {
          const idx = messages.findIndex((m) => m.type === type && check(m));
          if (idx >= 0) return messages.splice(idx, 1)[0];
          await new Promise((r) => setTimeout(r, 15));
        }
        throw Error("Missing " + type);
      },
    };
  }
  return { port, client };
}
test("two clients join, server enforces host, validates inputs, resumes and returns to room", async (t) => {
  const { client, port } = await setup(t);
  const health = await (
    await fetch("http://127.0.0.1:" + port + "/api/chaos")
  ).json();
  assert.equal(health.version, 1);
  const a = await client(),
    b = await client();
  a.send({ type: "create", mode: 2, name: "Host" });
  const { code } = await a.get("lobby");
  b.send({ type: "join", code, name: "Guest" });
  const { token } = await b.get("token");
  assert.equal((await b.get("lobby")).you, 1);
  b.send({ type: "start" });
  const c = await client();
  c.send({ type: "join", code, name: "Third" });
  assert.equal((await c.get("lobby")).people.length, 3);
  c.send({ type: "leave" });
  await a.get("lobby", (m) => m.people.length === 2);
  a.send({ type: "start" });
  const game = await a.get("start");
  assert.equal(game.seed, (await b.get("start")).seed);
  assert.equal(game.state.players.length, 8);
  b.ws.close();
  await once(b.ws, "close");
  const back = await client();
  back.send({ type: "resume", code, token });
  assert.equal((await back.get("start")).you, 1);
  await back.get("snapshot", (m) => m.state.t > 0);
  // The host can already have queued snapshots when the guest sends input.
  // A jump identifies the first server frame that processed this exact packet.
  back.send({
    type: "input",
    jump: true,
    x: 10000,
    y: 90,
    score: 123,
    finish: 2,
  });
  const s = (await a.get("snapshot", (m) => m.state.players[1].vy > 2)).state;
  assert.ok(s.t > 0 && s.t < 1);
  assert.deepEqual(
    s,
    (await back.get("snapshot", (m) => m.state.t === s.t)).state,
  );
  assert.ok(s.players[1].x > game.state.players[1].x);
  assert.ok(Math.abs(s.players[1].vx) < 9);
  assert.equal(s.players[1].score, 0);
  assert.equal(s.players[1].finish, 0);
  const end = await a.get("end");
  assert.ok(end.state.over);
  assert.deepEqual(end.state, (await back.get("end")).state);
  assert.equal((await back.get("lobby")).code, code);
});
test("matchmaking fills an eight-player public game and rejects late joins", async (t) => {
  const { client } = await setup(t);
  const group = await Promise.all(Array.from({ length: 8 }, client));
  for (const c of group) c.send({ type: "quick", mode: 1 });
  const starts = await Promise.all(group.map((c) => c.get("start")));
  assert.equal(new Set(starts.map((m) => m.seed)).size, 1);
  assert.equal(new Set(starts.map((m) => m.you)).size, 8);
  assert.equal(starts[0].state.players.filter((p) => p.bot).length, 0);
  const other = await client();
  other.send({ type: "join", code: (await group[0].get("token")).code });
  assert.match((await other.get("error")).message, /progress/);
});
test("WebSocket room enforces custom capacity and knockout rules", async (t) => {
  const { client } = await setup(t),
    host = await client(),
    guest = await client(),
    extra = await client();
  const settings = {
    capacity: 2,
    bots: false,
    difficulty: 2,
    lives: 1,
    chaos: false,
    time: 30,
  };
  host.send({ type: "create", mode: 5, settings });
  const { code } = await host.get("lobby");
  host.send({ type: "start" });
  assert.match((await host.get("notice")).message, /another player/);
  guest.send({ type: "join", code, hat: 2 });
  await guest.get("lobby");
  extra.send({ type: "join", code });
  assert.match((await extra.get("error")).message, /full/);
  host.send({ type: "start" });
  const round = await guest.get("start");
  assert.deepEqual(round.state.settings, settings);
  assert.equal(round.state.players.length, 2);
  assert.equal(round.state.players[1].hat, 2);
  assert.equal(round.state.players[0].lives, 1);
});
test("two WebSocket players see the same Grand Tour, jump, dive and reconnect", async (t) => {
  const { client } = await setup(t),
    a = await client(),
    b = await client();
  a.send({
    type: "create",
    mode: 9,
    settings: { series: 5, capacity: 2, bots: false, chaos: false, time: 30 },
  });
  const { code } = await a.get("lobby");
  b.send({ type: "join", code });
  const { token } = await b.get("token");
  await a.get("lobby", (m) => m.people.length === 2);
  a.send({ type: "start" });
  const start = await b.get("start");
  assert.equal(start.state.tour.route.length, 5);
  assert.deepEqual(start.state.tour, (await a.get("start")).state.tour);
  await a.get("snapshot", (m) => m.state.t > 0.08);
  a.send({ type: "input", jump: true });
  const air = await b.get("snapshot", (m) => m.state.players[0].vy > 2);
  a.send({ type: "input", dive: true, z: 1 });
  const dash = await b.get("snapshot", (m) => m.state.players[0].hasDived);
  assert.ok(dash.state.t > air.state.t);
  assert.deepEqual(
    (await a.get("snapshot", (m) => m.state.t === dash.state.t)).state,
    dash.state,
  );
  b.ws.close();
  await once(b.ws, "close");
  const c = await client();
  c.send({ type: "resume", code, token });
  const back = await c.get("start");
  assert.deepEqual(back.state.tour.route, start.state.tour.route);
  assert.equal(back.you, 1);
});

test("two WebSocket racers see the same boost in Midnight Rush", async (t) => {
  const { client } = await setup(t);
  const a = await client(),
    b = await client();
  a.send({ type: "create", mode: 12, settings: { capacity: 2, bots: false } });
  const { code } = await a.get("lobby");
  b.send({ type: "join", code });
  await b.get("lobby");
  a.send({ type: "start" });
  const game = await a.get("start");
  assert.equal(game.seed, (await b.get("start")).seed);
  assert.equal(game.state.stage, 12);
  await a.get("snapshot", (m) => m.state.t > 0.12);
  a.send({ type: "input", dash: true, x: 1, z: 1 });
  const s = (await b.get("snapshot", (m) => m.state.players[0].cool > 2.6))
    .state;
  assert.deepEqual(
    s,
    (await a.get("snapshot", (m) => m.state.t === s.t)).state,
  );
  assert.ok(s.players[0].burst > 0 && s.players[0].vx > 0);
});
