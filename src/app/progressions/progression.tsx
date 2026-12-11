"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useId, useState, useTransition, type SubmitEvent } from "react";
import { AuthField } from "@/components/auth-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { deleteProgression, editProgression, transferProgression, type ProgressionErrors } from "./server";

export type Progression = {
  id: number;
  name: string;
  description: string;
  githubRepoLink: string;
};

export const progressionDialogClass = "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg";

const fields = [
  { name: "name", label: "Name" },
  { name: "description", label: "Description" },
  { name: "githubRepoLink", label: "GitHub link" },
] as const;

const inputClass = "w-full rounded-lg border border-input bg-background/50 px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-rose-400 sm:text-sm";

export function useProgressionDialog(action: (form: FormData) => Promise<ProgressionErrors | undefined>) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<ProgressionErrors>({});
  const [pending, startTransition] = useTransition();

  function onOpenChange(nextOpen: boolean) {
    if (pending) return;
    if (nextOpen) setErrors({});
    setOpen(nextOpen);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    setErrors({});
    startTransition(async () => {
      try {
        const result = await action(form);
        if (result) setErrors(result);
        else setOpen(false);
      } catch (error) {
        unstable_rethrow(error);
        setErrors({ form: "Unable to complete your request. Please try again." });
      }
    });
  }

  return { open, onOpenChange, errors, pending, submit };
}

export function ProgressionFormError({ message }: { message?: string }) {
  return message ? <p role="alert" className="text-sm text-rose-300">{message}</p> : null;
}

export function ProgressionFields({
  progression,
  errors,
  disabled,
}: {
  progression?: Progression;
  errors: ProgressionErrors;
  disabled: boolean;
}) {
  const formId = useId();

  return fields.map(({ name, label }) => {
    const id = `${formId}-${name}`;
    const error = errors[name];
    const inputProps = {
      id,
      name,
      disabled,
      defaultValue: progression?.[name] ?? "",
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${id}-error` : undefined,
    };

    return (
      <div key={name} className="grid min-w-0 gap-2">
        <label htmlFor={id} className="font-medium">{label}</label>
        {name === "description" ? (
          <textarea
            {...inputProps}
            className={`${inputClass} field-sizing-content min-h-24 resize-none py-2`}
          />
        ) : (
          <input {...inputProps} type="text" className={`${inputClass} h-10`} />
        )}
        <p id={`${id}-error`} aria-live="polite" className="empty:hidden text-sm text-rose-300">
          {error}
        </p>
      </div>
    );
  });
}

function TransferOwnershipDialog({ id }: { id: number }) {
  const dialog = useProgressionDialog((form) => transferProgression(id, form));

  return (
    <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Transfer Ownership
      </DialogTrigger>
      <DialogContent className={progressionDialogClass} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Transfer Ownership</DialogTitle>
          <DialogDescription>Enter the username of the new owner.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" method="post" noValidate onSubmit={dialog.submit}>
          <fieldset disabled={dialog.pending}>
            <AuthField id="new-owner-username" label="New owner's username" error={dialog.errors["new-owner-username"] ?? ""} />
          </fieldset>
          <ProgressionFormError message={dialog.errors.form} />
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={dialog.pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={dialog.pending}>Transfer Ownership</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteProgressionDialog({ id, name }: { id: number; name: string }) {
  const dialog = useProgressionDialog(() => deleteProgression(id));

  return (
    <AlertDialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" />}>
        Delete Progression
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto">
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle>Delete Progression?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            Are you sure you want to delete {name}? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ProgressionFormError message={dialog.errors.form} />
        <form method="post" onSubmit={dialog.submit}>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={dialog.pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction type="submit" variant="destructive" disabled={dialog.pending}>Delete Progression</AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function ProgressionCard({ progression, ownerName }: { progression: Progression; ownerName?: string }) {
  const { id, name, description, githubRepoLink } = progression;
  const dialog = useProgressionDialog((form) => editProgression(id, form));
  return (
    <Card className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-5 ring-primary/20 transition hover:ring-primary/50 sm:px-6">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">
          <Link
            href={`/progressions/${id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            <span className="block truncate">{name}</span>
          </Link>
        </h2>
        {ownerName !== undefined && <p className="mt-1 wrap-anywhere text-muted-foreground">Owned by {ownerName}</p>}
        {description && <p className="mt-1 line-clamp-2 wrap-anywhere text-muted-foreground">{description}</p>}
        <a
          href={githubRepoLink}
          className="relative z-10 mt-2 block w-fit max-w-full truncate text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          {githubRepoLink}
        </a>
      </div>

      {ownerName === undefined && <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <DialogTrigger
          render={<Button type="button" variant="outline" className="relative z-10 h-9 px-4" aria-label={`Edit ${name}`} />}
        >
          Edit
        </DialogTrigger>
        <DialogContent className={progressionDialogClass} showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Edit Progression</DialogTitle>
            <DialogDescription className="wrap-anywhere">Update the details for {name}.</DialogDescription>
          </DialogHeader>
          <form id={`edit-progression-${id}`} className="grid gap-4" method="post" noValidate onSubmit={dialog.submit}>
            <ProgressionFields progression={progression} errors={dialog.errors} disabled={dialog.pending} />
            <ProgressionFormError message={dialog.errors.form} />
          </form>
          <fieldset disabled={dialog.pending} className="flex flex-wrap gap-2 border-t border-border pt-4">
            <TransferOwnershipDialog id={id} />
            <DeleteProgressionDialog id={id} name={name} />
          </fieldset>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={dialog.pending} />}>Cancel</DialogClose>
            <Button type="submit" form={`edit-progression-${id}`} disabled={dialog.pending}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </Card>
  );
}
