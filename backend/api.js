import { progress } from "./progress.js";
import { allow, visitor } from "./traffic.js";
import { dispatch } from "./rooms.js";
import { shop } from "./shop.js";
export async function api(request, env) {
  const url = new URL(request.url);
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  const json = (obj, status = 200) => Response.json(obj, { headers, status });
  try {
    if (url.pathname === "/api/profile" && request.method === "GET")
      return await progress(request, env, null, json);
    if (url.pathname === "/api/chaos")
      return json({
        version: 1,
        transport: "http",
        live: typeof WebSocketPair !== "undefined",
        board: [],
      });
    if (
      request.method !== "POST" ||
      !request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return json({ error: "Use same-site JSON." }, 403);
    if (Number(request.headers.get("content-length")) > 8192)
      return json({ error: "Payload too large." }, 413);
    const reader = request.body?.getReader(),
      decoder = new TextDecoder();
    let raw = "",
      size = 0;
    if (reader)
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 8192) {
          reader.cancel().catch(() => {});
          return json({ error: "Payload too large." }, 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
    let msg;
    try {
      msg = JSON.parse(raw + decoder.decode());
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }
    if (!msg || typeof msg !== "object" || Array.isArray(msg))
      return json({ error: "Invalid message." }, 400);
    if (url.pathname === "/api/profile")
      return await progress(request, env, msg, json);
    if (url.pathname === "/api/party") {
      if (!allow(visitor(request), msg.type))
        return json(
          {
            type: "error",
            message: "Too many requests. Try again in a moment.",
          },
          429,
        );
      return json(await dispatch(env.DB, msg));
    }
    if (url.pathname.startsWith("/api/shop/")) {
      let who = request.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)partyWallet=([a-f0-9-]{36})(?:;|$)/)?.[1];
      if (!who) {
        if (!url.pathname.endsWith("/wallet"))
          return json({ error: "Enable cookies and reopen the shop." }, 401);
        who = crypto.randomUUID();
        headers["Set-Cookie"] =
          "partyWallet=" +
          who +
          "; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax" +
          (env.local && url.protocol === "http:" ? "" : "; Secure");
      }
      return json(await shop(env, who, url.pathname.split("/").at(-1), msg));
    }
    return json({ error: "Not found" }, 404);
  } catch {
    return json({ error: "Service unavailable. Try again shortly." }, 503);
  }
}
