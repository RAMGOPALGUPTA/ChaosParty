import { openDB } from "./backend/sqlite.js";
import { serveAPI } from "./server.js";
export default {
  build: { outDir: "dist/client", chunkSizeWarningLimit: 850 },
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
