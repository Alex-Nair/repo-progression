import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { relations } from "./schema";

function openDatabase() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || !/^postgres(?:ql)?:\/\//i.test(url)) {
    throw new Error("Set DATABASE_URL to your PostgreSQL connection URL.");
  }

  return drizzle({ connection: { connectionString: url }, relations });
}

let database: ReturnType<typeof openDatabase> | undefined;

export function getDatabase() {
  return (database ??= openDatabase());
}

export type DatabaseTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export async function writeTransaction<T>(write: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await getDatabase().transaction(write, { isolationLevel: "serializable" });
    } catch (error) {
      const cause = error instanceof Error && error.cause ? error.cause : error;
      const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : null;
      // A concurrent insert can surface as a unique violation even after a precheck.
      if (attempt >= 2 || (code !== "40001" && code !== "40P01" && code !== "23505")) throw error;
    }
  }
}
