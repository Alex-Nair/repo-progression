import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDatabase } from "@/db";
import { progressions } from "@/db/schema";
import { getSession } from "@/lib/auth";
import ProgressionsClient from "./client";

async function Progressions() {
  const account = await getSession();
  if (!account) redirect("/login");

  const owned = getDatabase().select({
    id: progressions.id,
    name: progressions.name,
    description: progressions.description,
    githubRepoLink: progressions.githubRepoLink,
  }).from(progressions).where(eq(progressions.ownerId, account.id)).all();

  return <ProgressionsClient progressions={owned} />;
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
