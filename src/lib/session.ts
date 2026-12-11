import "server-only";

import { compare, hash } from "bcrypt";
import { and, eq, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase } from "@/db";
import { deleteUserProgressionData } from "@/db/delete-progressions";
import { users } from "@/db/schema";
import { clearSession, createSession, getSession } from "./auth";

const bcryptRounds = 12;
const bcryptMaxBytes = 72;
// Keep bcrypt work comparable when the identifier does not exist.
const dummyHash = `$2b$${String(bcryptRounds).padStart(2, "0")}$dIsrDC4Dy9bETISE2ZyREeIYnCIU6jp4W/OGZXZYzo98G/Hl8qOmy`;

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

export function updateAccountIdentifier(
  userId: number,
  field: "username" | "email",
  input: string,
) {
  const value = normalizeIdentifier(input);
  return getDatabase().transaction((tx) => {
    const conflict = tx.select({ id: users.id })
      .from(users)
      .where(and(ne(users.id, userId), matchesIdentifier(value)))
      .get();

    if (conflict) return "taken";

    const result = tx.update(users).set({ [field]: value }).where(eq(users.id, userId)).run();
    return result.changes === 0 ? "missing" : "updated";
  }, { behavior: "immediate" });
}

export async function updateAccountPassword(userId: number, current: string, next: string) {
  if (Buffer.byteLength(next, "utf8") > bcryptMaxBytes) return "too-long";
  if (Buffer.byteLength(current, "utf8") > bcryptMaxBytes) return "incorrect";

  const db = getDatabase();
  const user = db.select({ password: users.password }).from(users).where(eq(users.id, userId)).get();
  if (!user || !await compare(current, user.password)) return "incorrect";

  const password = await hash(next, bcryptRounds);
  const result = db.update(users).set({ password })
    .where(and(eq(users.id, userId), eq(users.password, user.password)))
    .run();
  return result.changes === 0 ? "incorrect" : "updated";
}

export async function deleteAccount(): Promise<never> {
  const account = await getSession();
  if (account) {
    getDatabase().transaction((tx) => {
      deleteUserProgressionData(tx, account.id);
      tx.delete(users).where(eq(users.id, account.id)).run();
    }, { behavior: "immediate" });
  }
  return signout();
}
