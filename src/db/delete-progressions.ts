import "server-only";

import { eq, inArray, type SQL } from "drizzle-orm";
import type { DatabaseTransaction } from "./index";
import { progressions, pullRequests, taskCategories, tasks, userAccess } from "./schema";

export async function deleteProgressions(tx: DatabaseTransaction, condition: SQL) {
  const ids = tx.select({ id: progressions.id }).from(progressions).where(condition);
  const categories = tx.select({ id: taskCategories.id }).from(taskCategories)
    .where(inArray(taskCategories.progressionId, ids));
  const progressionTasks = tx.select({ id: tasks.id }).from(tasks)
    .where(inArray(tasks.categoryId, categories));

  await tx.delete(pullRequests).where(inArray(pullRequests.taskId, progressionTasks));
  await tx.delete(tasks).where(inArray(tasks.categoryId, categories));
  await tx.delete(taskCategories).where(inArray(taskCategories.progressionId, ids));
  await tx.delete(userAccess).where(inArray(userAccess.progressionId, ids));
  const result = await tx.delete(progressions).where(condition);
  return result.rowCount ?? 0;
}

export async function deleteUserProgressionData(tx: DatabaseTransaction, userId: number) {
  await deleteProgressions(tx, eq(progressions.ownerId, userId));
  await tx.delete(pullRequests).where(eq(pullRequests.issuingUserId, userId));
  await tx.delete(userAccess).where(eq(userAccess.userId, userId));
}
