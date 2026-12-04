import "server-only";

import { compare, hash } from "bcrypt";
import { eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase } from "@/db";
import { users } from "@/db/schema";
import { clearSession, createSession } from "./auth";

const bcryptRounds = 12;
const bcryptMaxBytes = 72;
// Keep bcrypt work comparable when the identifier does not exist.
const dummyHash = "$2b$12$dIsrDC4Dy9bETISE2ZyREeIYnCIU6jp4W/OGZXZYzo98G/Hl8qOmy";

function normalizeIdentifier(value: string) {
  return value.trim().toLowerCase();
}

function matchesIdentifier(value: string) {
  return or(eq(users.username, value), eq(users.email, value));
}

export async function login(identifier: string, password: string) {
  if (Buffer.byteLength(password, "utf8") > bcryptMaxBytes) {
    return "invalid login";
  }

  const user = getDatabase()
    .select({ id: users.id, password: users.password })
    .from(users)
    .where(matchesIdentifier(normalizeIdentifier(identifier)))
    .get();

  const validPassword = await compare(password, user?.password ?? dummyHash);
  if (!user || !validPassword) return "invalid login";

  await createSession(String(user.id));
  redirect("/");
}

export async function signup(username: string, email: string, password: string) {
  if (Buffer.byteLength(password, "utf8") > bcryptMaxBytes) return "password";

  username = normalizeIdentifier(username);
  email = normalizeIdentifier(email);
  const passwordHash = await hash(password, bcryptRounds);

  const conflict = getDatabase().transaction((tx) => {
    // Both columns are accepted as login identifiers, so check both namespaces.
    if (tx.select({ id: users.id }).from(users).where(matchesIdentifier(username)).get()) {
      return "username";
    }
    if (tx.select({ id: users.id }).from(users).where(matchesIdentifier(email)).get()) {
      return "email";
    }
    tx.insert(users).values({ username, email, password: passwordHash }).run();
  }, { behavior: "immediate" });

  if (conflict) return conflict;

  return login(username, password);
}

export async function signout(): Promise<never> {
  await clearSession();
  redirect("/");
}
