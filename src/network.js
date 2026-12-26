import { remote } from "./remote.js";
import { modes, rules } from "./world.js";
let web,
  hosted = false;
import { user, clean } from "./profile.js";
let socket,
  session,
  retries = 0,
  wait,
  gen = 0;
let endpoint = "";
try {
  endpoint = localStorage.getItem("chaos-host") || "";
} catch {}
export const host = () => endpoint;
export function setHost(address) {
  const url = address ? new URL(address) : null;
  if (
    url &&
    (!["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash)
  )
    throw Error("Enter a server origin, including https://");
  if (url && location.protocol === "https:" && url.protocol !== "https:")
    throw Error("Use HTTPS for this server.");
  endpoint = url?.origin || "";
  try {
    localStorage.setItem("chaos-host", endpoint);
  } catch {}
}
export const serverInfo = async () => {
  if (endpoint) {
    hosted = false;
    return { version: 1 };
  }
  try {
    const r = await fetch("/api/chaos", { signal: AbortSignal.timeout(7000) });
    if (r.ok && r.headers.get("content-type")?.includes("application/json")) {
      const obj = await r.json();
      if (obj.version === 1) hosted = obj.transport === "http";
      if (obj.version === 1)
        return {
          version: 1,
          board: Array.isArray(obj.board)
            ? obj.board
                .filter(
                  (h) =>
                    Number.isInteger(h.mode) &&
                    h.mode >= 0 &&
                    h.mode < modes.length,
                )
                .slice(0, 20)
                .map((h) => ({ ...h, name: clean(h.name) }))
            : [],
        };
    }
  } catch {}
  return null;
};
export function send(data) {
  if (web) return web.send(data);
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
export function disconnect() {
  gen++;
  clearTimeout(wait);
  send({ type: "leave" });
  web = null;
  socket?.close();
  socket = null;
  session = null;
}
export function connect(type, code, receive, running, settings = {}) {
  disconnect();
  if (hosted && !endpoint) {
    web = remote(
      {
        type,
        code,
        mode: user.mode,
        name: user.name,
        skin: user.skin,
        trail: user.trail,
        hat: user.hat,
        settings,
      },
      receive,
    );
    return;
  }
  const current = gen;
  retries = 0;
  function open(resuming) {
    if (gen !== current) return;
    const ws = (socket = new WebSocket(
      (endpoint || location.origin).replace(/^http/, "ws") + "/game",
    ));
    const timeout = setTimeout(() => ws.close(), 6500);
    ws.onopen = () => {
      clearTimeout(timeout);
      send(
        resuming
          ? { type: "resume", ...session }
          : {
              type,
              mode: user.mode,
              code,
              name: user.name,
              skin: user.skin,
              trail: user.trail,
              hat: user.hat,
              settings,
            },
      );
    };
    ws.onmessage = (e) => {
      if (gen !== current) return;
      let msg;
      try {
        msg = JSON.parse(e.data);
        if (!msg || typeof msg.type !== "string") return;
        if (msg.type === "lobby" || msg.type === "start") {
          if (
            !Number.isInteger(msg.mode) ||
            msg.mode < 0 ||
            msg.mode >= modes.length ||
            !Number.isInteger(msg.you) ||
            msg.you < 0 ||
            msg.you > 7
          )
            throw Error();
        }
        if (
          msg.type === "lobby" &&
          (!msg.settings || !/^[A-Z2-9]{5}$/.test(msg.code))
        )
          throw Error();
        if (msg.type === "lobby") msg.settings = rules(msg.settings);
        const players = msg.people || msg.state?.players;
        if (players) {
          if (!Array.isArray(players) || players.length > 8) throw Error();
          for (const p of players) {
            p.name = clean(p.name);
            if (
              !Number.isInteger(p.skin) ||
              p.skin < 0 ||
              p.skin > 5 ||
              !Number.isInteger(p.trail) ||
              p.trail < 0 ||
              p.trail > 4
            )
              throw Error();
            if (
              msg.state &&
              ![
                p.id,
                p.x,
                p.y,
                p.z,
                p.finish,
                p.out,
                p.cool,
                p.score,
                p.kos,
                p.lives,
                p.punch,
                p.pulse,
              ].every(Number.isFinite)
            )
              throw Error();
          }
        }
      } catch {
        receive({
          type: "error",
          message: "The server returned invalid game data.",
        });
        return;
      }
      if (msg.type === "token") {
        session = { token: msg.token, code: msg.code };
        return;
      }
      if (msg.type === "start") retries = 0;
      receive(msg);
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (gen !== current) return;
      if (running() && session && retries++ < 3) {
        receive({ type: "retry" });
        wait = setTimeout(() => open(true), 700 * retries);
      } else
        receive({
          type: "error",
          message: "Connection closed. Check the server address and try again.",
        });
    };
  }
  open(false);
}
