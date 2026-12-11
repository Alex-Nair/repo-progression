import "server-only";

import { and, eq, exists, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDatabase } from "@/db";
import { progressions, userAccess } from "@/db/schema";
import { getSession } from "@/lib/auth";
import type { Member, Permissions } from "./model";
import { loadPullRequestStatuses } from "./github";

export async function loadProgression(id: string) {
  const account = await getSession();
  if (!account) redirect("/login");

  const progressionId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(progressionId)) redirect("/");

  const db = getDatabase();
  const viewerGrant = db.select({ id: userAccess.id }).from(userAccess).where(and(
    eq(userAccess.progressionId, progressionId),
    eq(userAccess.userId, account.id),
    or(eq(userAccess.readAccess, true), eq(userAccess.administratorAccess, true)),
  ));

  const record = db.query.progressions.findFirst({
    where: and(
      eq(progressions.id, progressionId),
      or(eq(progressions.ownerId, account.id), exists(viewerGrant)),
    ),
    with: {
      owner: { columns: { username: true } },
      categories: { with: { tasks: { with: { pullRequests: true } } } },
      accessGrants: {
        columns: {
          userId: true,
          readAccess: true,
          contributeAccess: true,
          reviewAccess: true,
          administratorAccess: true,
        },
        with: { user: { columns: { username: true } } },
      },
    },
  }).sync();
  if (!record) redirect("/");

  const { owner, categories, accessGrants, ...progression } = record;
  const members: Record<number, Member> = {};
  for (const { userId, user, ...access } of accessGrants) {
    members[userId] = { username: user.username, ...access };
  }

  const grant = members[account.id];
  const admin = progression.ownerId === account.id || grant?.administratorAccess === true;
  const permissions: Permissions = {
    admin,
    contribute: admin || grant?.contributeAccess === true,
    review: admin || grant?.reviewAccess === true,
  };

  const statuses = await loadPullRequestStatuses(categories.flatMap(({ tasks }) =>
    tasks.flatMap(({ pullRequests }) => pullRequests.map(({ pullRequestLink }) => pullRequestLink)),
  ));
  const board = categories.map((category) => ({
    ...category,
    tasks: category.tasks.map((task) => ({
      ...task,
      pullRequests: task.pullRequests.map((request) => ({
        ...request,
        status: statuses.get(request.pullRequestLink) ?? "awaiting" as const,
      })),
    })),
  }));

  return { progression, categories: board, ownerName: owner.username, members, permissions, viewerId: account.id };
}
