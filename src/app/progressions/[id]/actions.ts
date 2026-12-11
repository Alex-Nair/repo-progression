"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase } from "@/db";
import { progressions, pullRequests, taskCategories, tasks, userAccess, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { fetchPullRequest, parsePullRequestLink, type PullRequestStatus } from "./github";
import { colours, icons, type BoardChange, type BoardErrors, type BoardOperation } from "./model";

type Database = Pick<ReturnType<typeof getDatabase>, "select">;
type Result = { errors: BoardErrors } | { change: BoardChange };

const denied: Result = { errors: { form: "This action is unavailable or you no longer have permission." } };

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function validId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function viewer(db: Database, progressionId: number, userId: number) {
  const progression = db.select({ ownerId: progressions.ownerId }).from(progressions)
    .where(eq(progressions.id, progressionId)).get();
  if (!progression) return null;

  const grant = db.select().from(userAccess).where(and(
    eq(userAccess.progressionId, progressionId), eq(userAccess.userId, userId),
  )).get();
  const admin = progression.ownerId === userId || grant?.administratorAccess === true;
  if (!admin && !grant?.readAccess) return null;
  return {
    ownerId: progression.ownerId,
    admin,
    review: admin || grant?.reviewAccess === true,
    contribute: admin || grant?.contributeAccess === true,
  };
}

function categoryIn(db: Database, progressionId: number, id: unknown) {
  if (!validId(id)) return undefined;
  return db.select().from(taskCategories)
    .where(and(eq(taskCategories.id, id), eq(taskCategories.progressionId, progressionId))).get();
}

function taskIn(db: Database, progressionId: number, id: unknown) {
  if (!validId(id)) return undefined;
  return db.select({ task: tasks, isIssue: taskCategories.isIssue }).from(tasks)
    .innerJoin(taskCategories, eq(tasks.categoryId, taskCategories.id))
    .where(and(eq(tasks.id, id), eq(taskCategories.progressionId, progressionId))).get();
}

function manageablePullRequest(
  db: Database,
  progressionId: number,
  id: unknown,
  userId: number,
  review: boolean,
) {
  if (!validId(id)) return undefined;
  return db.select({ id: pullRequests.id, taskId: pullRequests.taskId }).from(pullRequests)
    .innerJoin(tasks, eq(tasks.id, pullRequests.taskId))
    .innerJoin(taskCategories, eq(taskCategories.id, tasks.categoryId))
    .where(and(
      eq(pullRequests.id, id),
      eq(taskCategories.progressionId, progressionId),
      eq(taskCategories.isIssue, false),
      review ? undefined : eq(pullRequests.issuingUserId, userId),
    )).get();
}

export async function mutateBoard(progressionId: number, operation: BoardOperation, form: FormData): Promise<Result> {
  const account = await getSession();
  if (!account) redirect("/login");
  if (!validId(progressionId) || !operation || !(form instanceof FormData)) return denied;
  const db = getDatabase();
  const name = text(form, "name").trim();
  const description = text(form, "description");
  const icon = text(form, "icon");
  let verifiedPullRequest: { url: string; status: PullRequestStatus } | undefined;

  if (operation.kind === "addPullRequest" || operation.kind === "editPullRequest") {
    const access = viewer(db, progressionId, account.id);
    if (!access) return denied;
    if (operation.kind === "addPullRequest") {
      const target = taskIn(db, progressionId, operation.id);
      if (!access.contribute || !target || target.isIssue) return denied;
    } else if (!manageablePullRequest(db, progressionId, operation.id, account.id, access.review)) {
      return denied;
    }

    const parsed = parsePullRequestLink(text(form, "pullRequestLink"));
    const errors: BoardErrors = {};
    if (!name) errors.name = "Enter a pull request name.";
    if (!parsed) errors.pullRequestLink = "Enter a direct GitHub pull request link.";
    if (!name || !parsed) return { errors };

    const status = await fetchPullRequest(parsed.endpoint, true);
    if (status === "missing") return { errors: { pullRequestLink: "GitHub could not find this pull request or it is inaccessible." } };
    if (status === "unavailable") return { errors: { pullRequestLink: "GitHub could not verify this pull request. Try again later." } };
    verifiedPullRequest = { url: parsed.url, status };
  }

  return db.transaction((tx): Result => {
    const access = viewer(tx, progressionId, account.id);
    if (!access) return denied;

    switch (operation.kind) {
      case "saveCategory": {
        if (!access.admin || typeof operation.isIssue !== "boolean") return denied;
        const { id, isIssue } = operation;
        if (id !== undefined && categoryIn(tx, progressionId, id)?.isIssue !== isIssue) return denied;

        const colour = text(form, "colour");
        const errors: BoardErrors = {};
        if (!name) errors.name = "Enter a category name.";
        else {
          const names = tx.select({ name: taskCategories.name }).from(taskCategories).where(and(
            eq(taskCategories.progressionId, progressionId), eq(taskCategories.isIssue, isIssue),
            id === undefined ? undefined : ne(taskCategories.id, id),
          )).all();
          if (names.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
            errors.name = "A category with this name already exists on this board.";
          }
        }
        if (!Object.hasOwn(colours, colour)) errors.colour = "Choose a category colour.";
        if (icon && !Object.hasOwn(icons, icon)) errors.icon = "Choose a listed icon.";
        if (Object.keys(errors).length) return { errors };

        const values = { name, description, colour, icon };
        const row = id === undefined
          ? tx.insert(taskCategories).values({ ...values, progressionId, isIssue }).returning().get()
          : tx.update(taskCategories).set(values).where(eq(taskCategories.id, id)).returning().get();
        return { change: { kind: "category", isIssue, row } };
      }
      case "saveTask": {
        const { id, isIssue } = operation;
        if (typeof isIssue !== "boolean") return denied;
        const current = id === undefined ? undefined : taskIn(tx, progressionId, id);
        if (id !== undefined && (!current || current.isIssue !== isIssue)) return denied;
        if (!access.admin && !(isIssue && access.contribute) && !(current && access.review)) return denied;

        const rawCategoryId = text(form, "categoryId");
        const category = categoryIn(tx, progressionId, /^[1-9]\d*$/.test(rawCategoryId) ? Number(rawCategoryId) : null);
        const errors: BoardErrors = {};
        if (!name) errors.name = `Enter a ${isIssue ? "issue" : "task"} name.`;
        if (icon && !Object.hasOwn(icons, icon)) errors.icon = "Choose a listed icon.";
        if (!category || category.isIssue !== isIssue) {
          errors.categoryId = "Choose a category on this board.";
          return { errors };
        }
        if (Object.keys(errors).length) return { errors };

        const values = { name, description, icon, categoryId: category.id };
        const row = current
          ? tx.update(tasks).set(values).where(eq(tasks.id, current.task.id)).returning().get()
          : tx.insert(tasks).values(values).returning().get();
        return { change: { kind: "task", isIssue, row } };
      }
      case "setComplete": {
        if (!access.review || typeof operation.complete !== "boolean") return denied;
        const target = taskIn(tx, progressionId, operation.id);
        if (!target) return denied;
        const row = tx.update(tasks).set({ complete: operation.complete })
          .where(eq(tasks.id, target.task.id)).returning().get();
        return { change: { kind: "task", isIssue: target.isIssue, row } };
      }
      case "addPullRequest": {
        const target = taskIn(tx, progressionId, operation.id);
        if (!access.contribute || !target || target.isIssue || !verifiedPullRequest) return denied;
        const row = tx.insert(pullRequests).values({
          taskId: target.task.id, issuingUserId: account.id, name, description,
          pullRequestLink: verifiedPullRequest.url,
        }).returning().get();
        return { change: { kind: "pullRequest", isIssue: target.isIssue, row: { ...row, status: verifiedPullRequest.status } } };
      }
      case "editPullRequest":
      case "deletePullRequest": {
        const target = manageablePullRequest(tx, progressionId, operation.id, account.id, access.review);
        if (!target) return denied;
        const request = eq(pullRequests.id, target.id);
        if (operation.kind === "deletePullRequest") {
          tx.delete(pullRequests).where(request).run();
          return { change: { kind: "deletePullRequest", isIssue: false, ...target } };
        }
        if (!verifiedPullRequest) return denied;
        const row = tx.update(pullRequests).set({
          name, description, pullRequestLink: verifiedPullRequest.url,
        }).where(request).returning().get();
        return { change: { kind: "pullRequest", isIssue: false, row: { ...row, status: verifiedPullRequest.status } } };
      }
      case "deleteTask": {
        if (!access.admin) return denied;
        const target = taskIn(tx, progressionId, operation.id);
        if (!target) return denied;
        tx.delete(pullRequests).where(eq(pullRequests.taskId, target.task.id)).run();
        tx.delete(tasks).where(eq(tasks.id, target.task.id)).run();
        return { change: { kind: "deleteTask", isIssue: target.isIssue, id: target.task.id } };
      }
      case "deleteCategory": {
        if (!access.admin) return denied;
        const category = categoryIn(tx, progressionId, operation.id);
        if (!category) return denied;
        const categoryTasks = tx.select({ id: tasks.id }).from(tasks).where(eq(tasks.categoryId, category.id));
        tx.delete(pullRequests).where(inArray(pullRequests.taskId, categoryTasks)).run();
        tx.delete(tasks).where(eq(tasks.categoryId, category.id)).run();
        tx.delete(taskCategories).where(eq(taskCategories.id, category.id)).run();
        return { change: { kind: "deleteCategory", isIssue: category.isIssue, id: category.id } };
      }
      case "saveMember":
      case "removeMember": {
        if (!access.admin) return denied;
        const editing = operation.id !== undefined;
        const username = text(form, "username").trim().toLowerCase();
        if (!editing && !username) return { errors: { username: "Enter a username." } };
        if (editing && !validId(operation.id)) return denied;

        const user = tx.select({ id: users.id, username: users.username }).from(users)
          .where(editing && validId(operation.id) ? eq(users.id, operation.id) : eq(users.username, username)).get();
        if (!user) return editing ? denied : { errors: { username: "No user has that username." } };
        if (!editing && user.id === access.ownerId) return { errors: { username: "This user already owns the progression." } };

        const membership = and(eq(userAccess.progressionId, progressionId), eq(userAccess.userId, user.id));
        const existing = tx.select({ id: userAccess.id }).from(userAccess).where(membership).get();
        if (editing && !existing) return denied;
        if (!editing && existing) return { errors: { username: "This user is already a member." } };

        const reload = user.id === account.id;
        if (operation.kind === "removeMember") {
          tx.delete(userAccess).where(membership).run();
          return { change: reload ? { kind: "reload" } : { kind: "member", id: user.id, member: null } };
        }

        const flags = {
          readAccess: true,
          contributeAccess: form.get("contributeAccess") === "on",
          reviewAccess: form.get("reviewAccess") === "on",
          administratorAccess: form.get("administratorAccess") === "on",
        };
        if (editing) tx.update(userAccess).set(flags).where(membership).run();
        else tx.insert(userAccess).values({ ...flags, progressionId, userId: user.id }).run();

        return { change: reload ? { kind: "reload" } : { kind: "member", id: user.id, member: { username: user.username, ...flags } } };
      }
      default:
        return denied;
    }
  }, { behavior: "immediate" });
}
