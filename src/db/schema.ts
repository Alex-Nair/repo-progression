import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
});

export const progressions = sqliteTable("progressions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  githubRepoLink: text("github_repo_link").notNull(),
  ownerId: integer("owner_id").notNull().references(() => users.id),
}, (table) => [
  unique("progressions_owner_name_unique").on(table.ownerId, table.name),
]);

export const taskCategories = sqliteTable("task_categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  progressionId: integer("progression_id").notNull().references(() => progressions.id),
  isIssue: integer("is_issue", { mode: "boolean" }).notNull().default(false),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  colour: text("colour").notNull(),
  icon: text("icon").notNull().default(""),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull().references(() => taskCategories.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default(""),
  complete: integer("complete", { mode: "boolean" }).notNull().default(false),
});

export const pullRequests = sqliteTable("pull_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id").notNull().references(() => tasks.id),
  issuingUserId: integer("issuing_user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  pullRequestLink: text("pull_request_link").notNull(),
});

export const userAccess = sqliteTable("user_access", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  progressionId: integer("progression_id").notNull().references(() => progressions.id),
  userId: integer("user_id").notNull().references(() => users.id),
  readAccess: integer("read_access", { mode: "boolean" }).notNull().default(false),
  contributeAccess: integer("contribute_access", { mode: "boolean" }).notNull().default(false),
  reviewAccess: integer("review_access", { mode: "boolean" }).notNull().default(false),
  administratorAccess: integer("administrator_access", { mode: "boolean" }).notNull().default(false),
}, (table) => [
  unique("user_access_progression_user_unique").on(table.progressionId, table.userId),
]);

export const usersRelations = relations(users, ({ many }) => ({
  ownedProgressions: many(progressions),
  issuedPullRequests: many(pullRequests),
  accessGrants: many(userAccess),
}));

export const progressionsRelations = relations(progressions, ({ one, many }) => ({
  owner: one(users, { fields: [progressions.ownerId], references: [users.id] }),
  categories: many(taskCategories),
  accessGrants: many(userAccess),
}));

export const taskCategoriesRelations = relations(taskCategories, ({ one, many }) => ({
  progression: one(progressions, {
    fields: [taskCategories.progressionId],
    references: [progressions.id],
  }),
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  category: one(taskCategories, { fields: [tasks.categoryId], references: [taskCategories.id] }),
  pullRequests: many(pullRequests),
}));

export const pullRequestsRelations = relations(pullRequests, ({ one }) => ({
  task: one(tasks, { fields: [pullRequests.taskId], references: [tasks.id] }),
  issuingUser: one(users, { fields: [pullRequests.issuingUserId], references: [users.id] }),
}));

export const userAccessRelations = relations(userAccess, ({ one }) => ({
  progression: one(progressions, {
    fields: [userAccess.progressionId],
    references: [progressions.id],
  }),
  user: one(users, { fields: [userAccess.userId], references: [users.id] }),
}));
