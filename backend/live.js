import { allow, visitor } from "./traffic.js";
import { dispatch } from "./rooms.js";
// Each socket belongs to a single player. Database revisions, not isolate
// affinity, serialize the simulation when players land on different workers.
export function live(request, env) {
  const origin = request.headers.get("Origin");
  if (
    request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
    origin !== new URL(request.url).origin
  )
    return new Response(null, { status: 403 });
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  attach(server, env.DB, visitor(request));
  return new Response(null, { status: 101, webSocket: client });
}
export function attach(server, db, address) {
  let busy = false,
    slot = null,
    last = 0;
  server.addEventListener("message", async ({ data }) => {
    if (typeof data !== "string" || data.length > 4000) {
      server.close(1008, "Invalid input");
      return;
    }
    if (busy || Date.now() - last < 12) {
      server.send('{"type":"busy"}');
      return;
    }
    last = Date.now();
    busy = true;
    try {
      const msg = JSON.parse(data);
      if (!allow(address, msg?.type)) {
        server.send(
          JSON.stringify({
            type: "error",
            message: "Too many requests. Try again in a moment.",
          }),
        );
        return;
      }
      if (
        slot &&
        (msg.code !== slot.code ||
          msg.secret !== slot.secret ||
          !["start", "sync", "leave", "return"].includes(msg.type))
      )
        throw Error();
      const response = await dispatch(db, msg);
      if (response.secret)
        slot = { code: response.code, secret: response.secret };
      server.send(JSON.stringify(response));
    } catch {
      server.close(1011, "Room error");
    } finally {
      busy = false;
    }
  });
}
