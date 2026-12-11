import "server-only";

import { eq, inArray, type SQL } from "drizzle-orm";
import type { getDatabase } from "./index";
import { progressions, pullRequests, taskCategories, tasks, userAccess } from "./schema";

type Transaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export function deleteProgressions(tx: Transaction, condition: SQL) {
  const ids = tx.select({ id: progressions.id }).from(progressions).where(condition);
  const categories = tx.select({ id: taskCategories.id }).from(taskCategories)
    .where(inArray(taskCategories.progressionId, ids));
  const progressionTasks = tx.select({ id: tasks.id }).from(tasks)
    .where(inArray(tasks.categoryId, categories));

  tx.delete(pullRequests).where(inArray(pullRequests.taskId, progressionTasks)).run();
  tx.delete(tasks).where(inArray(tasks.categoryId, categories)).run();
  tx.delete(taskCategories).where(inArray(taskCategories.progressionId, ids)).run();
  tx.delete(userAccess).where(inArray(userAccess.progressionId, ids)).run();
  return tx.delete(progressions).where(condition).run().changes;
}

export function deleteUserProgressionData(tx: Transaction, userId: number) {
  deleteProgressions(tx, eq(progressions.ownerId, userId));
  tx.delete(pullRequests).where(eq(pullRequests.issuingUserId, userId)).run();
  tx.delete(userAccess).where(eq(userAccess.userId, userId)).run();
}
