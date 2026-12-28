import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { randomInt, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  COUNT,
  DT,
  modes,
  roster,
  newMatch,
  step,
  clamp,
  ranking,
  rules,
} from "./src/world.js";
import { openDB } from "./backend/sqlite.js";
import { api } from "./backend/api.js";
import { clean } from "./src/profile.js";

const dist = resolve("dist/client");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};
const send = (ws, msg) => {
  if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 300000)
    ws.send(JSON.stringify(msg));
};
const idx = (n, max) => (Number.isInteger(n) && n >= 0 && n < max ? n : 0);
const axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
export function createGameServer({ path = ":memory:" } = {}) {
  const db = openDB(path);
  const rooms = new Map(),
    board = [];
  const http = createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, "http://localhost");
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Chaos-Release", "0.6.0");
    if (url.pathname === "/healthz") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(JSON.stringify({ status: "ok", release: "0.6.0" }));
    }
    if (url.pathname === "/api/chaos") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(JSON.stringify({ version: 1, rooms: rooms.size, board }));
    }
    if (url.pathname.startsWith("/api/")) {
      return serveAPI(req, res, db);
    }
    const file = resolve(
      dist,
      "." + (url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!file.startsWith(dist + sep) || !mime[extname(file)]) {
      res.writeHead(404);
      return res.end();
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[extname(file)],
        "Cache-Control": url.pathname.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  const wss = new WebSocketServer({
    server: http,
    path: "/game",
    maxPayload: 1536,
    perMessageDeflate: false,
  });
  function addRoom(mode, quick, settings = {}) {
    let code;
    do {
      code = Array.from(
        { length: 5 },
        () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[randomInt(31)],
      ).join("");
    } while (rooms.has(code));
    const room = {
      mode,
      code,
      quick,
      members: [],
      settings: rules(settings),
      start: quick ? Date.now() + 8000 : 0,
    };
    rooms.set(code, room);
    return room;
  }
  function broadcast(r, msg) {
    for (const c of r.members) send(c.ws, msg);
  }
  function lobby(r) {
    r.members.forEach((c, i) => {
      send(c.ws, {
        type: "lobby",
        code: r.code,
        you: i,
        mode: r.mode,
        quick: r.quick,
        settings: r.settings,
        wait: r.quick ? Math.max(0, r.start - Date.now()) : 0,
        people: r.members.map((m) => m.info),
      });
    });
  }
  function begin(r) {
    if (r.game || !r.members.length) return;
    if (!r.settings.bots && r.members.length < 2)
      return send(r.members[0].ws, {
        type: "notice",
        message: "Wait for another player.",
      });
    const seed = randomInt(1000000);
    r.seed = seed;
    r.game = newMatch(
      r.mode,
      seed,
      r.members.map((c) => c.info),
      r.settings.bots ? r.settings.capacity : r.members.length,
      r.settings,
    );
    r.members.forEach((c, i) => {
      c.input = {};
      send(c.ws, {
        type: "start",
        mode: r.mode,
        seed,
        you: i,
        state: r.game.state,
      });
    });
  }
  function leave(ws, explicit = false) {
    const c = ws.member;
    if (!c || c.ws !== ws) return;
    const r = c.room;
    c.ws = null;
    ws.member = null;
    if (r.game) {
      const player = r.game.state.players[r.members.indexOf(c)];
      player.bot = true;
      if (explicit) c.token = null;
      if (!r.members.some((m) => m.ws || m.token)) rooms.delete(r.code);
    } else {
      r.members = r.members.filter((m) => m !== c);
      if (r.members.length) lobby(r);
      else rooms.delete(r.code);
    }
  }
  function finish(r) {
    const s = r.game.state;
    const winner = ranking(r.game.map, s)[0];
    if (!winner.bot && (!r.game.map.race || winner.finish)) {
      board.unshift({ name: winner.name, mode: s.stage, time: Date.now() });
      board.splice(20);
    }
    broadcast(r, { type: "end", state: s });
    r.game = null;
    r.members = r.members.filter((m) => m.ws);
    if (!r.members.length || r.quick) {
      rooms.delete(r.code);
      for (let c of r.members) c.ws.member = null;
    } else lobby(r);
  }
  wss.on("connection", (ws) => {
    if (wss.clients.size > 256) {
      ws.close(1013);
      return;
    }
    ws.alive = true;
    ws.on("pong", () => (ws.alive = true));
    ws.on("error", () => ws.terminate());
    let last = Date.now(),
      budget = 120;
    const fail = (message) => send(ws, { type: "error", message });
    ws.on("close", () => leave(ws));
    ws.on("message", (data, isBinary) => {
      const now = Date.now();
      budget = Math.min(120, budget + (now - last) * 0.075) - 1;
      last = now;
      if (isBinary || budget < 0) {
        ws.close(1008);
        return;
      }
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") return;
      const c = ws.member;
      if (!c) {
        const mode = idx(msg.mode, modes.length);
        if (msg.type === "resume") {
          const r = rooms.get(msg.code);
          const i = r?.members.findIndex(
            (m) => !!m.token && m.token === msg.token && !m.ws,
          );
          if (!r?.game || !(i >= 0)) return fail("That match has ended.");
          const member = r.members[i];
          ws.member = member;
          member.ws = ws;
          member.input = {};
          r.game.state.players[i].bot = false;
          return send(ws, {
            type: "start",
            mode: r.mode,
            seed: r.seed,
            you: i,
            state: r.game.state,
          });
        }
        if (!["join", "create", "quick"].includes(msg.type)) return;
        const r =
          msg.type === "join"
            ? rooms.get(msg.code)
            : msg.type === "create"
              ? addRoom(mode, false, msg.settings)
              : [...rooms.values()].find(
                  (room) =>
                    room.quick &&
                    room.mode === mode &&
                    !room.game &&
                    room.members.length < COUNT,
                ) || addRoom(mode, true);
        if (!r) return fail("Room not found. Check the code.");
        if (r.game) return fail("Round in progress. Join after the finish.");
        if (r.members.length >= r.settings.capacity)
          return fail("Room is full.");
        const info = {
          name: clean(typeof msg.name === "string" ? msg.name : ""),
          skin: idx(msg.skin, roster.length),
          trail: idx(msg.trail, 5),
          hat: idx(msg.hat, 4),
        };
        ws.member = { ws, room: r, info, token: randomUUID(), input: {} };
        r.members.push(ws.member);
        send(ws, { type: "token", token: ws.member.token, code: r.code });
        lobby(r);
        if (r.quick && r.members.length === COUNT) begin(r);
        return;
      }
      const r = c.room;
      if (msg.type === "leave") return leave(ws, true);
      if (msg.type === "start" && !r.quick && r.members[0] === c)
        return begin(r);
      if (msg.type === "input" && r.game) {
        c.input = {
          x: axis(msg.x),
          z: axis(msg.z),
          jump: c.input.jump || msg.jump === true,
          dash: c.input.dash || msg.dash === true,
          punch: c.input.punch || msg.punch === true,
          grab: c.input.grab || msg.grab === true,
          dive: c.input.dive || msg.dive === true,
        };
        c.lastInput = now;
      }
    });
  });
  let prev = performance.now(),
    lag = 0,
    tick = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    lag += Math.min(0.2, (now - prev) / 1000);
    prev = now;
    while (lag >= DT) {
      lag -= DT;
      tick++;
      for (let r of rooms.values()) {
        if (!r.game) {
          if (r.quick && Date.now() >= r.start) begin(r);
          continue;
        }
        step(
          r.game,
          r.members.map((c) => (Date.now() - c.lastInput > 350 ? {} : c.input)),
        );
        for (let c of r.members)
          c.input.jump =
            c.input.dash =
            c.input.punch =
            c.input.grab =
            c.input.dive =
              false;
        if (r.game.state.over) finish(r);
        else if (tick % 3 === 0)
          broadcast(r, { type: "snapshot", state: r.game.state });
      }
    }
  }, 8);
  const ping = setInterval(() => {
    for (let ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else {
        ws.alive = false;
        ws.ping();
      }
    }
  }, 15000);
  http.on("close", () => {
    clearInterval(loop);
    clearInterval(ping);
    wss.close();
    db.close();
  });
  return http;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT) || 3000;
  createGameServer({ path: process.env.CHAOS_DB || "data/game.sqlite" }).listen(
    port,
    "0.0.0.0",
    () => console.log("Chaos Party listening on http://localhost:" + port),
  );
}

export async function serveAPI(req, res, db) {
  try {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8192) {
        res.writeHead(413);
        res.end();
        return;
      }
    }
    const url = new URL(req.url, "http://localhost");
    const out = await api(
      new Request(url, {
        headers: req.headers,
        method: req.method,
        body: body || undefined,
      }),
      { ...process.env, DB: db, local: true },
    );
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch {
    res.writeHead(400);
    res.end();
  }
}
