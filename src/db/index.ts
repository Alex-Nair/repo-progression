import "server-only";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

function openDatabase() {
  const sqlite = new Database(process.env.SQLITE_PATH || "./repo-progression.sqlite", {
    fileMustExist: true,
  });
  return drizzle(sqlite);
}

let database: ReturnType<typeof openDatabase> | undefined;

export function getDatabase() {
  return (database ??= openDatabase());
}
