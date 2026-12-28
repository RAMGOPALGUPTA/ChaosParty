import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
export function openDB(path = "data/game.sqlite") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;");
  if (!db.prepare("PRAGMA user_version").get().user_version) {
    db.exec(
      "BEGIN;" +
        readFileSync(
          new URL("../drizzle/0000_chaos.sql", import.meta.url),
          "utf8",
        ) +
        "PRAGMA user_version=1;COMMIT;",
    );
  }
  if (db.prepare("PRAGMA user_version").get().user_version < 2) {
    db.exec(
      "BEGIN;" +
        readFileSync(
          new URL("../drizzle/0001_profiles.sql", import.meta.url),
          "utf8",
        ) +
        "PRAGMA user_version=2;COMMIT;",
    );
  }
  return {
    close() {
      db.close();
    },
    prepare(sql) {
      const statement = db.prepare(sql);
      let params = [];
      return {
        bind(...values) {
          params = values;
          return this;
        },
        async first() {
          return statement.get(...params);
        },
        async all() {
          return { results: statement.all(...params) };
        },
        async run() {
          return { meta: statement.run(...params) };
        },
      };
    },
  };
}
