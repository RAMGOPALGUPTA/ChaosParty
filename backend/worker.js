import { live } from "./live.js";
import { api } from "./api.js";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/healthz")
      return Response.json(
        { status: "ok", release: "0.6.0" },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (path === "/api/live" && typeof WebSocketPair !== "undefined")
      return live(request, env);
    if (path.startsWith("/api/"))
      return api(request, { ...env, DB: env.DB, managedIdentity: true });
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    const file = ASSET_TABLE[path === "/" ? "/index.html" : path];
    if (!Array.isArray(file))
      return new Response("Missing file", { status: 404 });
    const [mime, b64] = file;
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": mime,
          "Referrer-Policy": "no-referrer",
          "X-Chaos-Release": "0.6.0",
          "Cache-Control": path.startsWith("/assets/")
            ? "private, max-age=31536000, immutable"
            : "no-cache",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  },
};
