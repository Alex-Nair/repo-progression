"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDatabase } from "@/db";
import { progressions, pullRequests, taskCategories, tasks, userAccess, users } from "@/db/schema";
import { getSession } from "@/lib/auth";

export type ProgressionErrors = Partial<Record<
  "name" | "description" | "githubRepoLink" | "new-owner-username" | "form",
  string
>>;

const listPath = "/progressions";
const repositoryPattern = /^(?:https:\/\/)?github\.com\/([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/([a-z\d_.-]{1,100})\/?$/i;
const unavailable = { form: "This progression is no longer available to manage." };
const duplicateName = "You already own a progression with this name.";

async function requireAccount() {
  const account = await getSession();
  if (!account) redirect("/login");
  return account;
}

function ownedProgression(id: number, ownerId: number) {
  return and(eq(progressions.id, id), eq(progressions.ownerId, ownerId));
}

function nameConflict(ownerId: number, name: string, exceptId?: number) {
  return and(
    eq(progressions.ownerId, ownerId),
    eq(progressions.name, name),
    exceptId === undefined ? undefined : ne(progressions.id, exceptId),
  );
}

async function validateProgression(form: FormData, ownerId: number, exceptId?: number) {
  const rawName = form.get("name");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const description = form.get("description");
  const rawLink = form.get("githubRepoLink");
  const match = typeof rawLink === "string" ? repositoryPattern.exec(rawLink.trim()) : null;
  const errors: ProgressionErrors = {};

  if (!name) {
    errors.name = "Enter a progression name.";
  } else if (getDatabase().select({ id: progressions.id }).from(progressions)
    .where(nameConflict(ownerId, name, exceptId)).get()) {
    errors.name = duplicateName;
  }
  if (!match || match[2] === "." || match[2] === "..") {
    errors.githubRepoLink = "Enter a direct GitHub repository link, such as github.com/owner/repo.";
    return { errors } as const;
  }
  if (errors.name) return { errors } as const;

  const [, owner, repo] = match;
  const token = process.env.GITHUB_TOKEN?.trim();
  const headers = new Headers({ Accept: "application/vnd.github+json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);

  try {
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 404) {
      return { errors: { githubRepoLink: "GitHub could not find this repository or it is private and inaccessible." } } as const;
    }
    if (!response.ok) {
      return { errors: { githubRepoLink: "GitHub could not verify this repository right now. Try again later." } } as const;
    }
  } catch {
    return { errors: { githubRepoLink: "GitHub could not verify this repository right now. Try again later." } } as const;
  }

  return {
    values: {
      name,
      description: typeof description === "string" ? description : "",
      githubRepoLink: `https://github.com/${owner}/${repo}`,
    },
  } as const;
}

export async function createProgression(form: FormData): Promise<ProgressionErrors | undefined> {
  const account = await requireAccount();
  const result = await validateProgression(form, account.id);
  if (!result.values) return result.errors;
  const { values } = result;

  const db = getDatabase();
  const created = db.transaction((tx) => {
    if (tx.select({ id: progressions.id }).from(progressions).where(nameConflict(account.id, values.name)).get()) return;
    return tx.insert(progressions).values({ ...values, ownerId: account.id })
      .returning({ id: progressions.id }).get();
  }, { behavior: "immediate" });

  if (!created) return { name: duplicateName };
  revalidatePath(listPath);
  redirect(`${listPath}/${created.id}`);
}

export async function editProgression(id: number, form: FormData): Promise<ProgressionErrors | undefined> {
  const account = await requireAccount();
  if (!Number.isSafeInteger(id) || id < 1) return unavailable;
  const db = getDatabase();
  const owned = ownedProgression(id, account.id);
  if (!db.select({ id: progressions.id }).from(progressions).where(owned).get()) return unavailable;

  const result = await validateProgression(form, account.id, id);
  if (!result.values) return result.errors;
  const { values } = result;

  const errors = db.transaction((tx) => {
    if (tx.select({ id: progressions.id }).from(progressions).where(nameConflict(account.id, values.name, id)).get()) {
      return { name: duplicateName };
    }
    if (!tx.update(progressions).set(values).where(owned).run().changes) return unavailable;
  }, { behavior: "immediate" });

  if (errors) return errors;
  revalidatePath(listPath);
  revalidatePath(`${listPath}/${id}`);
}

export async function transferProgression(id: number, form: FormData): Promise<ProgressionErrors | undefined> {
  const account = await requireAccount();
  if (!Number.isSafeInteger(id) || id < 1) return unavailable;
  const username = form.get("new-owner-username");
  if (typeof username !== "string" || !username.trim()) {
    return { "new-owner-username": "Enter the new owner's username." };
  }

  const errors = getDatabase().transaction((tx) => {
    const owned = ownedProgression(id, account.id);
    const progression = tx.select({ name: progressions.name }).from(progressions).where(owned).get();
    if (!progression) return unavailable;

    const newOwner = tx.select({ id: users.id }).from(users)
      .where(eq(users.username, username.trim().toLowerCase())).get();
    if (!newOwner) return { "new-owner-username": "No user has that username." };
    if (newOwner.id === account.id) return { "new-owner-username": "You already own this progression." };
    if (tx.select({ id: progressions.id }).from(progressions).where(nameConflict(newOwner.id, progression.name)).get()) {
      return { "new-owner-username": "This user already owns a progression with this name." };
    }

    tx.update(progressions).set({ ownerId: newOwner.id }).where(owned).run();
  }, { behavior: "immediate" });

  if (errors) return errors;
  revalidatePath(listPath);
  revalidatePath(`${listPath}/${id}`);
}

export async function deleteProgression(id: number): Promise<ProgressionErrors | undefined> {
  const account = await requireAccount();
  if (!Number.isSafeInteger(id) || id < 1) return unavailable;

  const deleted = getDatabase().transaction((tx) => {
    const owned = ownedProgression(id, account.id);
    if (!tx.select({ id: progressions.id }).from(progressions).where(owned).get()) return false;

    const categories = tx.select({ id: taskCategories.id }).from(taskCategories)
      .where(eq(taskCategories.progressionId, id));
    const progressionTasks = tx.select({ id: tasks.id }).from(tasks)
      .where(inArray(tasks.categoryId, categories));

    tx.delete(pullRequests).where(inArray(pullRequests.taskId, progressionTasks)).run();
    tx.delete(tasks).where(inArray(tasks.categoryId, categories)).run();
    tx.delete(taskCategories).where(eq(taskCategories.progressionId, id)).run();
    tx.delete(userAccess).where(eq(userAccess.progressionId, id)).run();
    tx.delete(progressions).where(owned).run();
    return true;
  }, { behavior: "immediate" });

  if (!deleted) return unavailable;
  revalidatePath(listPath);
  revalidatePath(`${listPath}/${id}`);
}
