"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import ProgressionCard, {
  ProgressionFields,
  ProgressionFormError,
  progressionDialogClass,
  useProgressionDialog,
  type Progression,
} from "./progression";
import { createProgression } from "./server";

const byName = (a: Progression, b: Progression) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });

export default function ProgressionsClient({ progressions, sharedProgressions }: {
  progressions: Progression[];
  sharedProgressions: (Progression & { ownerName: string })[];
}) {
  const dialog = useProgressionDialog(createProgression);
  const sortedProgressions = [...progressions].sort(byName);
  const sortedShared = [...sharedProgressions].sort(byName);

  return (
    <main className="landing-background flex flex-1 flex-col px-5 pb-28 pt-12 sm:px-8 sm:pt-16">
      <section className="mx-auto w-full max-w-3xl">
        <h1 className="mb-6 text-3xl font-semibold tracking-tight sm:text-4xl">Progressions</h1>
        {sortedProgressions.length ? (
          <ul className="grid gap-3">
            {sortedProgressions.map((progression) => (
              <li key={progression.id}>
                <ProgressionCard progression={progression} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Create your first progression to get started</p>
        )}
        <section className="mt-10" aria-labelledby="shared-progressions">
          <h2 id="shared-progressions" className="mb-4 text-xl font-semibold">Shared Progressions</h2>
          {sortedShared.length ? (
            <ul className="grid gap-3">
              {sortedShared.map((progression) => (
                <li key={progression.id}>
                  <ProgressionCard progression={progression} ownerName={progression.ownerName} />
                </li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground">No progressions have been shared with you.</p>}
        </section>
      </section>

      <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <DialogTrigger
          render={<Button type="button" className="fixed bottom-5 right-5 z-20 h-11 px-5 shadow-lg shadow-black/30 sm:bottom-8 sm:right-8" />}
        >
          Create Progression
        </DialogTrigger>
        <DialogContent className={progressionDialogClass} showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Create Progression</DialogTitle>
            <DialogDescription>Add the details for your GitHub repository.</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" method="post" noValidate onSubmit={dialog.submit}>
            <ProgressionFields errors={dialog.errors} disabled={dialog.pending} />
            <ProgressionFormError message={dialog.errors.form} />
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={dialog.pending} />}>Cancel</DialogClose>
              <Button type="submit" disabled={dialog.pending}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
