import { live } from "./live.js";
import { api } from "./api.js";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/live" && typeof WebSocketPair !== "undefined")
      return live(request, env);
    if (path.startsWith("/api/")) return api(request, env);
    const file = ASSET_TABLE[path === "/" ? "/index.html" : path];
    if (!Array.isArray(file))
      return new Response("Missing file", { status: 404 });
    const [mime, b64] = file;
    return new Response(
      Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": mime,
          "Cache-Control": path.startsWith("/assets/")
            ? "private, max-age=31536000, immutable"
            : "no-cache",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  },
};
