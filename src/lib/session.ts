import "server-only";

import { compare, hash } from "bcrypt";
import { and, eq, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase, writeTransaction } from "@/db";
import { deleteUserProgressionData } from "@/db/delete-progressions";
import { users } from "@/db/schema";
import { clearSession, createSession, getSession } from "./auth";

const bcryptRounds = 12;
const bcryptMaxBytes = 72;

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

  const [user] = await getDatabase()
    .select({ id: users.id, password: users.password })
    .from(users)
    .where(matchesIdentifier(normalizeIdentifier(identifier)))
    .limit(1);
  
    if (!user) return "invalid login";

  const validPassword = await compare(password, user.password);
  if (!validPassword) return "invalid login";

  await createSession(String(user.id));
  redirect("/");
}

export async function signup(username: string, email: string, password: string) {
  if (Buffer.byteLength(password, "utf8") > bcryptMaxBytes) return "password";

  username = normalizeIdentifier(username);
  email = normalizeIdentifier(email);
  const passwordHash = await hash(password, bcryptRounds);

  const conflict = await writeTransaction(async (tx) => {
    // Both columns are accepted as login identifiers, so check both namespaces.
    const [sameUsername] = await tx.select({ id: users.id }).from(users).where(matchesIdentifier(username)).limit(1);
    if (sameUsername) {
      return "username";
    }
    const [sameEmail] = await tx.select({ id: users.id }).from(users).where(matchesIdentifier(email)).limit(1);
    if (sameEmail) {
      return "email";
    }
    await tx.insert(users).values({ username, email, password: passwordHash });
  });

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
  return writeTransaction(async (tx) => {
    const [conflict] = await tx.select({ id: users.id })
      .from(users)
      .where(and(ne(users.id, userId), matchesIdentifier(value)))
      .limit(1);

    if (conflict) return "taken";

    const result = await tx.update(users).set({ [field]: value }).where(eq(users.id, userId));
    return result.rowCount === 0 ? "missing" : "updated";
  });
}

export async function updateAccountPassword(userId: number, current: string, next: string) {
  if (Buffer.byteLength(next, "utf8") > bcryptMaxBytes) return "too-long";
  if (Buffer.byteLength(current, "utf8") > bcryptMaxBytes) return "incorrect";

  const db = getDatabase();
  const [user] = await db.select({ password: users.password }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user || !await compare(current, user.password)) return "incorrect";

  const password = await hash(next, bcryptRounds);
  const result = await db.update(users).set({ password })
    .where(and(eq(users.id, userId), eq(users.password, user.password)));
  return result.rowCount === 0 ? "incorrect" : "updated";
}

export async function deleteAccount(): Promise<never> {
  const account = await getSession();
  if (account) {
    await writeTransaction(async (tx) => {
      await deleteUserProgressionData(tx, account.id);
      await tx.delete(users).where(eq(users.id, account.id));
    });
  }
  return signout();
}
