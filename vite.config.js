import { openDB } from "./backend/sqlite.js";
import { serveAPI } from "./server.js";
export default ({ mode }) => {
  const portal = mode === "portal" || mode === "portal-full";
  return {
    base: portal ? "./" : "/",
    define: {
      __PARTY_PORTAL__: portal,
      __PARTY_FULL__: mode === "portal-full",
    },
    build: {
      outDir: portal ? "builds/" + mode : "dist/client",
      chunkSizeWarningLimit: 850,
    },
    plugins: [
      {
        name: "local-party-api",
        configureServer(server) {
          const db = openDB("data/preview.sqlite");
          server.httpServer?.on("close", () => db.close());
          server.middlewares.use((req, res, next) =>
            req.url.startsWith("/api/") ? serveAPI(req, res, db) : next(),
          );
        },
      },
    ],
  };
};
