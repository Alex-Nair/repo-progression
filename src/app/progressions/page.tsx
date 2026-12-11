import { and, eq, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDatabase } from "@/db";
import { progressions, userAccess, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import ProgressionsClient from "./client";

async function Progressions() {
  const account = await getSession();
  if (!account) redirect("/login");

  const db = getDatabase();
  const columns = {
    id: progressions.id,
    name: progressions.name,
    description: progressions.description,
    githubRepoLink: progressions.githubRepoLink,
  };
  const owned = db.select(columns).from(progressions)
    .where(eq(progressions.ownerId, account.id)).all();
  const shared = db.select({ ...columns, ownerName: users.username })
    .from(userAccess)
    .innerJoin(progressions, eq(progressions.id, userAccess.progressionId))
    .innerJoin(users, eq(users.id, progressions.ownerId))
    .where(and(
      eq(userAccess.userId, account.id),
      ne(progressions.ownerId, account.id),
      or(eq(userAccess.readAccess, true), eq(userAccess.administratorAccess, true)),
    )).all();

  return <ProgressionsClient progressions={owned} sharedProgressions={shared} />;
}

export default function ProgressionsPage() {
  return (
    <Suspense fallback={
      <main className="landing-background grid flex-1 place-items-center p-5">
        <p role="status" className="text-muted-foreground">Loading your progressions...</p>
      </main>
    }>
      <Progressions />
    </Suspense>
  );
}
