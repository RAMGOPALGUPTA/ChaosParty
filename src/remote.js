// Same-origin request/response transport used by the hosted worker.
// Keep one request in flight and retain one-shot presses until acknowledged.
export function remote(start, receive, live = false) {
  let code = start.code,
    secret,
    closed = false,
    playing = false,
    finished = false,
    timer,
    pending = {},
    command = "",
    lastLobby = "",
    failures = 0;
  let socket = null;
  async function upgrade() {
    try {
      const ws = new WebSocket(
        location.origin.replace(/^http/, "ws") + "/api/live",
      );
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ws.close();
          reject();
        }, 2300);
        ws.onopen = () => {
          clearTimeout(timer);
          resolve();
        };
        ws.onerror = () => {
          clearTimeout(timer);
          reject();
        };
      });
      if (closed) ws.close();
      else socket = ws;
    } catch {
      socket = null;
    }
  }
  const post = async (payload) => {
    if (socket?.readyState === 1 && payload.type !== "leave") {
      const ws = socket;
      return new Promise((resolve, reject) => {
        const stop = () => {
          clearTimeout(timer);
          ws.onmessage = ws.onclose = null;
        };
        const fail = () => {
          stop();
          socket = null;
          ws.close();
          reject(Error("Socket lost"));
        };
        const timer = setTimeout(fail, 3500);
        ws.onmessage = ({ data }) => {
          try {
            const result = JSON.parse(data);
            stop();
            resolve(result);
          } catch {
            fail();
          }
        };
        ws.onclose = fail;
        ws.send(JSON.stringify(payload));
      });
    }
    const res = await fetch("/api/party", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    if (res.status === 429)
      return {
        type: "error",
        message: "Too many requests. Please wait a moment.",
      };
    if (!res.ok) throw Error("room service");
    return res.json();
  };
  const merge = (input) => {
    pending = {
      x: input.x,
      z: input.z,
      jump: !!(pending.jump || input.jump),
      dash: !!(pending.dash || input.dash),
      punch: !!(pending.punch || input.punch),
      grab: !!(pending.grab || input.grab),
      dive: !!(pending.dive || input.dive),
    };
  };
  async function poll() {
    if (closed || finished) return;
    const began = performance.now(),
      input = pending,
      op = command;
    pending = { x: input.x, z: input.z };
    command = "";
    try {
      const m = await post(
        !secret ? start : { type: op || "sync", code, secret, input },
      );
      if (closed) {
        if (m.secret)
          post({ type: "leave", secret: m.secret, code: m.code }).catch(
            () => {},
          );
        return;
      }
      if (m.type === "error" || m.error) {
        receive({ type: "error", message: m.message || m.error });
        return;
      }
      failures = 0;
      if (m.type === "busy") {
        merge({ ...input, x: pending.x, z: pending.z });
        command ||= op;
      }
      if (m.secret) {
        secret = m.secret;
        code = m.code;
        delete m.secret;
      }
      if (m.type === "notice") receive(m);
      if (m.type === "lobby") {
        const key = JSON.stringify([m.people, m.you, m.code]);
        if (lastLobby !== key) {
          receive(m);
          lastLobby = key;
        }
        playing = false;
      } else if (m.type === "frame") {
        if (!playing) receive({ ...m, type: "start" });
        else receive({ type: "snapshot", state: m.state });
        playing = true;
        lastLobby = "";
      } else if (m.type === "end") {
        if (!playing) {
          receive({ ...m, type: "start", state: { ...m.state, over: false } });
        }
        pending = {};
        lastLobby = "";
        finished = true;
        playing = false;
        receive(m);
        return;
      }
    } catch {
      if (closed) return;
      merge({ ...input, x: pending.x, z: pending.z });
      if (op === "return") command = op;
      if (++failures >= 4 || !secret) {
        receive({
          type: "error",
          message: "Room service unavailable. Please retry.",
        });
        return;
      }
      receive({ type: "retry" });
    }
    timer = setTimeout(
      poll,
      Math.max(
        12,
        (command ? 0 : playing ? (socket?.readyState === 1 ? 55 : 85) : 520) -
          (performance.now() - began),
      ),
    );
  }
  if (live) upgrade().then(poll);
  else poll();
  return {
    send(msg) {
      if (msg.type === "leave") {
        closed = true;
        socket?.close();
        clearTimeout(timer);
        if (secret) post({ type: "leave", code, secret }).catch(() => {});
        return;
      }
      if (msg.type === "input") merge(msg);
      else if (msg.type === "start" || msg.type === "return") {
        command = msg.type;
        if (finished) {
          finished = false;
          poll();
        }
      }
    },
  };
}
