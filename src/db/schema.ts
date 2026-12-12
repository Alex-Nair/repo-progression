import { defineRelations } from "drizzle-orm";
import { bigint, boolean, pgTable, text, unique } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
});

export const progressions = pgTable("progressions", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  githubRepoLink: text("github_repo_link").notNull(),
  ownerId: bigint("owner_id", { mode: "number" }).notNull().references(() => users.id),
}, (table) => [
  unique("progressions_owner_name_unique").on(table.ownerId, table.name),
]);

export const taskCategories = pgTable("task_categories", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  progressionId: bigint("progression_id", { mode: "number" }).notNull().references(() => progressions.id),
  isIssue: boolean("is_issue").notNull().default(false),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  colour: text("colour").notNull(),
  icon: text("icon").notNull().default(""),
});

export const tasks = pgTable("tasks", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  categoryId: bigint("category_id", { mode: "number" }).notNull().references(() => taskCategories.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default(""),
  complete: boolean("complete").notNull().default(false),
});

export const pullRequests = pgTable("pull_requests", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  taskId: bigint("task_id", { mode: "number" }).notNull().references(() => tasks.id),
  issuingUserId: bigint("issuing_user_id", { mode: "number" }).notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  pullRequestLink: text("pull_request_link").notNull(),
});

export const userAccess = pgTable("user_access", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  progressionId: bigint("progression_id", { mode: "number" }).notNull().references(() => progressions.id),
  userId: bigint("user_id", { mode: "number" }).notNull().references(() => users.id),
  readAccess: boolean("read_access").notNull().default(false),
  contributeAccess: boolean("contribute_access").notNull().default(false),
  reviewAccess: boolean("review_access").notNull().default(false),
  administratorAccess: boolean("administrator_access").notNull().default(false),
}, (table) => [
  unique("user_access_progression_user_unique").on(table.progressionId, table.userId),
]);

export const relations = defineRelations({
  users, progressions, taskCategories, tasks, pullRequests, userAccess,
}, (r) => ({
  users: {
    ownedProgressions: r.many.progressions(),
    issuedPullRequests: r.many.pullRequests(),
    accessGrants: r.many.userAccess(),
  },
  progressions: {
    owner: r.one.users({ from: r.progressions.ownerId, to: r.users.id, optional: false }),
    categories: r.many.taskCategories(),
    accessGrants: r.many.userAccess(),
  },
  taskCategories: {
    progression: r.one.progressions({ from: r.taskCategories.progressionId, to: r.progressions.id, optional: false }),
    tasks: r.many.tasks(),
  },
  tasks: {
    category: r.one.taskCategories({ from: r.tasks.categoryId, to: r.taskCategories.id, optional: false }),
    pullRequests: r.many.pullRequests(),
  },
  pullRequests: {
    task: r.one.tasks({ from: r.pullRequests.taskId, to: r.tasks.id, optional: false }),
    issuingUser: r.one.users({ from: r.pullRequests.issuingUserId, to: r.users.id, optional: false }),
  },
  userAccess: {
    progression: r.one.progressions({ from: r.userAccess.progressionId, to: r.progressions.id, optional: false }),
    user: r.one.users({ from: r.userAccess.userId, to: r.users.id, optional: false }),
  },
}));
