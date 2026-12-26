import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocketServer, WebSocket } from "ws";
import { openDB } from "../backend/sqlite.js";
import { attach, live } from "../backend/live.js";
import { remote } from "../src/remote.js";

test("hosted bridge rejects cross-origin upgrades before opening a room", () => {
  const request = new Request("https://party.example/api/live", {
    headers: { Origin: "https://other.example", Upgrade: "websocket" },
  });
  assert.equal(live(request, {}).status, 403);
});
test(
  "hosted browser transport uses persistent sockets, then survives a lost socket via HTTP",
  { timeout: 15000 },
  async (t) => {
    const db = openDB(":memory:"),
      wss = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    const { api } = await import("../backend/api.js");
    await once(wss, "listening");
    const sockets = [],
      clients = [];
    wss.on("connection", (socket) => {
      sockets.push(socket);
      attach(socket, db);
    });
    const origin = "http://127.0.0.1:" + wss.address().port;
    const previous = {
      fetch: globalThis.fetch,
      WebSocket: globalThis.WebSocket,
      location: globalThis.location,
    };
    let polls = 0;
    Object.assign(globalThis, {
      location: { origin },
      WebSocket,
      fetch: (url, opts) => {
        assert.equal(url, "/api/party");
        polls++;
        return api(new Request(origin + url, opts), { DB: db });
      },
    });
    t.after(() => {
      clients.forEach((c) => c.send({ type: "leave" }));
      sockets.forEach((s) => s.terminate());
      wss.close();
      Object.assign(globalThis, previous);
      db.close();
    });
    function player(init) {
      const inbox = [];
      const c = remote(init, (m) => inbox.push(m), true);
      clients.push(c);
      return {
        send: c.send,
        async wait(type, when = () => true) {
          for (let i = 0; i < 340; i++) {
            const error = inbox.find((m) => m.type === "error");
            if (error) throw Error(error.message);
            const found = inbox.find((m) => m.type === type && when(m));
            if (found) return found;
            await new Promise((r) => setTimeout(r, 20));
          }
          throw Error("Missing " + type);
        },
      };
    }
    const a = player({
      type: "create",
      name: "Host",
      mode: 8,
      settings: { series: 5, bots: false, chaos: false },
    });
    const { code } = await a.wait("lobby");
    const b = player({ type: "join", code, name: "Guest" });
    await b.wait("lobby");
    await a.wait("lobby", (m) => m.people.length === 2);
    a.send({ type: "start" });
    const frame = await a.wait("start");
    assert.equal((await b.wait("start")).seed, frame.seed);
    assert.equal(sockets.length, 2);
    assert.equal(polls, 0);
    await b.wait("snapshot", (m) => m.state.t > 0);
    sockets[0].terminate();
    a.send({ type: "input", jump: true });
    const jumped = await b.wait("snapshot", (m) => m.state.players[0].vy > 2);
    assert.ok(jumped.state.t > 0);
    assert.ok(polls > 0);
    assert.deepEqual(jumped.state.tour.route, frame.state.tour.route);
  },
);
