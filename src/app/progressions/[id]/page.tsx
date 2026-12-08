import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDatabase } from "@/db";
import { progressions } from "@/db/schema";
import { getSession } from "@/lib/auth";

type ProgressionPageProps = { params: Promise<{ id: string }> };

async function ProgressionDetails({ params }: ProgressionPageProps) {
  const account = await getSession();
  if (!account) redirect("/login");

  const { id } = await params;
  const progressionId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(progressionId)) notFound();

  const progression = getDatabase().select().from(progressions)
    .where(and(eq(progressions.id, progressionId), eq(progressions.ownerId, account.id))).get();
  if (!progression) notFound();

  return (
    <main className="landing-background flex flex-1 flex-col px-5 py-12 sm:px-8">
      <div className="mx-auto grid w-full max-w-3xl gap-5">
        <Link href="/progressions" className="w-fit text-sm text-primary underline-offset-4 hover:underline">
          Back to progressions
        </Link>
        <Card className="ring-primary/20 [--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle><h1 className="wrap-anywhere text-3xl font-semibold">{progression.name}</h1></CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {progression.description && (
              <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">{progression.description}</p>
            )}
            <a href={progression.githubRepoLink} className="w-fit wrap-anywhere text-primary underline-offset-4 hover:underline">
              {progression.githubRepoLink}
            </a>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

export default function ProgressionPage({ params }: ProgressionPageProps) {
  return (
    <Suspense fallback={null}>
      <ProgressionDetails params={params} />
    </Suspense>
  );
}
