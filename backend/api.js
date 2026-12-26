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
    const raw = await request.text();
    if (raw.length > 8192) return json({ error: "Payload too large." }, 413);
    const msg = JSON.parse(raw);
    if (!msg || typeof msg !== "object")
      return json({ error: "Invalid message." }, 400);
    if (url.pathname === "/api/party") return json(await dispatch(env.DB, msg));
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
