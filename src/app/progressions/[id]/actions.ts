"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase, writeTransaction } from "@/db";
import { progressions, pullRequests, taskCategories, tasks, userAccess, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { fetchPullRequest, parsePullRequestLink, type PullRequestStatus } from "./github";
import { colours, icons, type BoardChange, type BoardErrors, type BoardOperation } from "./model";

type Database = Pick<ReturnType<typeof getDatabase>, "select">;
type Result = { errors: BoardErrors } | { change: BoardChange };

const denied: Result = { errors: { form: "This action is unavailable or you no longer have permission." } };
const wrongRepository: Result = { errors: { pullRequestLink: "This pull request must target the progression's GitHub repository." } };

function repositoryName(link: string) {
  return link.trim().replace(/^(?:https:\/\/)?github\.com\//i, "").replace(/\/$/, "").toLowerCase();
}

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function validId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

async function viewer(db: Database, progressionId: number, userId: number) {
  const [progression] = await db.select({
    ownerId: progressions.ownerId,
    githubRepoLink: progressions.githubRepoLink,
  }).from(progressions)
    .where(eq(progressions.id, progressionId)).limit(1);
  if (!progression) return null;

  const [grant] = await db.select().from(userAccess).where(and(
    eq(userAccess.progressionId, progressionId), eq(userAccess.userId, userId),
  )).limit(1);
  const admin = progression.ownerId === userId || grant?.administratorAccess === true;
  if (!admin && !grant?.readAccess) return null;
  return {
    ownerId: progression.ownerId,
    githubRepoLink: progression.githubRepoLink,
    admin,
    review: admin || grant?.reviewAccess === true,
    contribute: admin || grant?.contributeAccess === true,
  };
}

async function categoryIn(db: Database, progressionId: number, id: unknown) {
  if (!validId(id)) return undefined;
  const [row] = await db.select().from(taskCategories)
    .where(and(eq(taskCategories.id, id), eq(taskCategories.progressionId, progressionId))).limit(1);
  return row;
}

async function taskIn(db: Database, progressionId: number, id: unknown) {
  if (!validId(id)) return undefined;
  const [row] = await db.select({ task: tasks, isIssue: taskCategories.isIssue }).from(tasks)
    .innerJoin(taskCategories, eq(tasks.categoryId, taskCategories.id))
    .where(and(eq(tasks.id, id), eq(taskCategories.progressionId, progressionId))).limit(1);
  return row;
}

async function manageablePullRequest(
  db: Database,
  progressionId: number,
  id: unknown,
  userId: number,
  review: boolean,
) {
  if (!validId(id)) return undefined;
  const [row] = await db.select({ id: pullRequests.id, taskId: pullRequests.taskId }).from(pullRequests)
    .innerJoin(tasks, eq(tasks.id, pullRequests.taskId))
    .innerJoin(taskCategories, eq(taskCategories.id, tasks.categoryId))
    .where(and(
      eq(pullRequests.id, id),
      eq(taskCategories.progressionId, progressionId),
      eq(taskCategories.isIssue, false),
      review ? undefined : eq(pullRequests.issuingUserId, userId),
    )).limit(1);
  return row;
}

export async function mutateBoard(progressionId: number, operation: BoardOperation, form: FormData): Promise<Result> {
  const account = await getSession();
  if (!account) redirect("/login");
  if (!validId(progressionId) || !operation || !(form instanceof FormData)) return denied;
  const db = getDatabase();
  const name = text(form, "name").trim();
  const description = text(form, "description");
  const icon = text(form, "icon");
  let verifiedPullRequest: { url: string; status: PullRequestStatus; repository: string } | undefined;

  if (operation.kind === "addPullRequest" || operation.kind === "editPullRequest") {
    const access = await viewer(db, progressionId, account.id);
    if (!access) return denied;
    if (operation.kind === "addPullRequest") {
      const target = await taskIn(db, progressionId, operation.id);
      if (!access.contribute || !target || target.isIssue) return denied;
    } else if (!await manageablePullRequest(db, progressionId, operation.id, account.id, access.review)) {
      return denied;
    }

    const parsed = parsePullRequestLink(text(form, "pullRequestLink"));
    const errors: BoardErrors = {};
    if (!name) errors.name = "Enter a pull request name.";
    if (!parsed) errors.pullRequestLink = "Enter a direct GitHub pull request link.";
    if (!name || !parsed) return { errors };

    const repository = repositoryName(access.githubRepoLink);
    if (parsed.repository !== repository) return wrongRepository;

    const details = await fetchPullRequest(parsed.endpoint, true);
    if (details === "missing") return { errors: { pullRequestLink: "GitHub could not find this pull request or it is inaccessible." } };
    if (details === "unavailable" || !details.baseRepository) {
      return { errors: { pullRequestLink: "GitHub could not verify this pull request. Try again later." } };
    }
    if (details.baseRepository !== repository) return wrongRepository;
    verifiedPullRequest = { url: parsed.url, status: details.status, repository };
  }

  return writeTransaction(async (tx): Promise<Result> => {
    const access = await viewer(tx, progressionId, account.id);
    if (!access) return denied;
    if (verifiedPullRequest && verifiedPullRequest.repository !== repositoryName(access.githubRepoLink)) {
      return wrongRepository;
    }

    switch (operation.kind) {
      case "saveCategory": {
        if (!access.admin || typeof operation.isIssue !== "boolean") return denied;
        const { id, isIssue } = operation;
        if (id !== undefined && (await categoryIn(tx, progressionId, id))?.isIssue !== isIssue) return denied;

        const colour = text(form, "colour");
        const errors: BoardErrors = {};
        if (!name) errors.name = "Enter a category name.";
        else {
          const names = await tx.select({ name: taskCategories.name }).from(taskCategories).where(and(
            eq(taskCategories.progressionId, progressionId), eq(taskCategories.isIssue, isIssue),
            id === undefined ? undefined : ne(taskCategories.id, id),
          ));
          if (names.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
            errors.name = "A category with this name already exists on this board.";
          }
        }
        if (!Object.hasOwn(colours, colour)) errors.colour = "Choose a category colour.";
        if (icon && !Object.hasOwn(icons, icon)) errors.icon = "Choose a listed icon.";
        if (Object.keys(errors).length) return { errors };

        const values = { name, description, colour, icon };
        const [row] = id === undefined
          ? await tx.insert(taskCategories).values({ ...values, progressionId, isIssue }).returning()
          : await tx.update(taskCategories).set(values).where(eq(taskCategories.id, id)).returning();
        return { change: { kind: "category", isIssue, row } };
      }
      case "saveTask": {
        const { id, isIssue } = operation;
        if (typeof isIssue !== "boolean") return denied;
        const current = id === undefined ? undefined : await taskIn(tx, progressionId, id);
        if (id !== undefined && (!current || current.isIssue !== isIssue)) return denied;
        if (!access.admin && !(isIssue && access.contribute) && !(current && access.review)) return denied;

        const rawCategoryId = text(form, "categoryId");
        const category = await categoryIn(tx, progressionId, /^[1-9]\d*$/.test(rawCategoryId) ? Number(rawCategoryId) : null);
        const errors: BoardErrors = {};
        if (!name) errors.name = `Enter a ${isIssue ? "issue" : "task"} name.`;
        if (icon && !Object.hasOwn(icons, icon)) errors.icon = "Choose a listed icon.";
        if (!category || category.isIssue !== isIssue) {
          errors.categoryId = "Choose a category on this board.";
          return { errors };
        }
        if (Object.keys(errors).length) return { errors };

        const values = { name, description, icon, categoryId: category.id };
        const [row] = current
          ? await tx.update(tasks).set(values).where(eq(tasks.id, current.task.id)).returning()
          : await tx.insert(tasks).values(values).returning();
        return { change: { kind: "task", isIssue, row } };
      }
      case "setComplete": {
        if (!access.review || typeof operation.complete !== "boolean") return denied;
        const target = await taskIn(tx, progressionId, operation.id);
        if (!target) return denied;
        const [row] = await tx.update(tasks).set({ complete: operation.complete })
          .where(eq(tasks.id, target.task.id)).returning();
        return { change: { kind: "task", isIssue: target.isIssue, row } };
      }
      case "addPullRequest": {
        const target = await taskIn(tx, progressionId, operation.id);
        if (!access.contribute || !target || target.isIssue || !verifiedPullRequest) return denied;
        const [row] = await tx.insert(pullRequests).values({
          taskId: target.task.id, issuingUserId: account.id, name, description,
          pullRequestLink: verifiedPullRequest.url,
        }).returning();
        return { change: { kind: "pullRequest", isIssue: target.isIssue, row: { ...row, status: verifiedPullRequest.status } } };
      }
      case "editPullRequest":
      case "deletePullRequest": {
        const target = await manageablePullRequest(tx, progressionId, operation.id, account.id, access.review);
        if (!target) return denied;
        const request = eq(pullRequests.id, target.id);
        if (operation.kind === "deletePullRequest") {
          await tx.delete(pullRequests).where(request);
          return { change: { kind: "deletePullRequest", isIssue: false, ...target } };
        }
        if (!verifiedPullRequest) return denied;
        const [row] = await tx.update(pullRequests).set({
          name, description, pullRequestLink: verifiedPullRequest.url,
        }).where(request).returning();
        return { change: { kind: "pullRequest", isIssue: false, row: { ...row, status: verifiedPullRequest.status } } };
      }
      case "deleteTask": {
        if (!access.admin) return denied;
        const target = await taskIn(tx, progressionId, operation.id);
        if (!target) return denied;
        await tx.delete(pullRequests).where(eq(pullRequests.taskId, target.task.id));
        await tx.delete(tasks).where(eq(tasks.id, target.task.id));
        return { change: { kind: "deleteTask", isIssue: target.isIssue, id: target.task.id } };
      }
      case "deleteCategory": {
        if (!access.admin) return denied;
        const category = await categoryIn(tx, progressionId, operation.id);
        if (!category) return denied;
        const categoryTasks = tx.select({ id: tasks.id }).from(tasks).where(eq(tasks.categoryId, category.id));
        await tx.delete(pullRequests).where(inArray(pullRequests.taskId, categoryTasks));
        await tx.delete(tasks).where(eq(tasks.categoryId, category.id));
        await tx.delete(taskCategories).where(eq(taskCategories.id, category.id));
        return { change: { kind: "deleteCategory", isIssue: category.isIssue, id: category.id } };
      }
      case "saveMember":
      case "removeMember": {
        if (!access.admin) return denied;
        const editing = operation.id !== undefined;
        const username = text(form, "username").trim().toLowerCase();
        if (!editing && !username) return { errors: { username: "Enter a username." } };
        if (editing && !validId(operation.id)) return denied;

        const [user] = await tx.select({ id: users.id, username: users.username }).from(users)
          .where(editing && validId(operation.id) ? eq(users.id, operation.id) : eq(users.username, username)).limit(1);
        if (!user) return editing ? denied : { errors: { username: "No user has that username." } };
        if (!editing && user.id === access.ownerId) return { errors: { username: "This user already owns the progression." } };

        const membership = and(eq(userAccess.progressionId, progressionId), eq(userAccess.userId, user.id));
        const [existing] = await tx.select({ id: userAccess.id }).from(userAccess).where(membership).limit(1);
        if (editing && !existing) return denied;
        if (!editing && existing) return { errors: { username: "This user is already a member." } };

        const reload = user.id === account.id;
        if (operation.kind === "removeMember") {
          await tx.delete(userAccess).where(membership);
          return { change: reload ? { kind: "reload" } : { kind: "member", id: user.id, member: null } };
        }

        const flags = {
          readAccess: true,
          contributeAccess: form.get("contributeAccess") === "on",
          reviewAccess: form.get("reviewAccess") === "on",
          administratorAccess: form.get("administratorAccess") === "on",
        };
        if (editing) await tx.update(userAccess).set(flags).where(membership);
        else await tx.insert(userAccess).values({ ...flags, progressionId, userId: user.id });

        return { change: reload ? { kind: "reload" } : { kind: "member", id: user.id, member: { username: user.username, ...flags } } };
      }
      default:
        return denied;
    }
  });
}
