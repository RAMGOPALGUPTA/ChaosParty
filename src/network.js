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
  if (endpoint) return { version: 1 };
  try {
    const r = await fetch("/api/chaos", { signal: AbortSignal.timeout(2000) });
    if (r.ok && r.headers.get("content-type")?.includes("application/json")) {
      const obj = await r.json();
      if (obj.version === 1)
        return {
          version: 1,
          board: Array.isArray(obj.board)
            ? obj.board
                .filter(
                  (h) => Number.isInteger(h.mode) && h.mode >= 0 && h.mode < 5,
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
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
export function disconnect() {
  gen++;
  clearTimeout(wait);
  send({ type: "leave" });
  socket?.close();
  socket = null;
  session = null;
}
export function connect(type, code, receive, running) {
  disconnect();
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
            msg.mode >= 5 ||
            !Number.isInteger(msg.you) ||
            msg.you < 0 ||
            msg.you > 7
          )
            throw Error();
        }
        if (msg.type === "lobby" && !/^[A-Z2-9]{5}$/.test(msg.code))
          throw Error();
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
              ![p.id, p.x, p.y, p.z, p.finish, p.out, p.cool, p.score].every(
                Number.isFinite,
              )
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
