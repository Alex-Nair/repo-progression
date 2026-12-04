"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition, type SubmitEvent } from "react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  changeEmail,
  changePassword,
  changeUsername,
  confirmAccountDeletion,
  confirmSignout,
} from "./server";

type EditField = {
  id: string;
  label: string;
  type?: "email" | "password";
  autoComplete: string;
};

function AccountDetail({
  label,
  value,
  fields,
  save,
}: {
  label: string;
  value: string;
  fields: EditField[];
  save: (formData: FormData) => Promise<{ field: string; message: string } | undefined>;
}) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(event.currentTarget);
    setErrors({});
    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const error = await save(formData);
      if (error) {
        setErrors({ [error.field]: error.message });
        return;
      }

      setOpen(false);
    } catch (error) {
      unstable_rethrow(error);
      setSubmissionError("Unable to save the change. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="mt-1 wrap-anywhere text-muted-foreground">{value}</p>
      </div>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (isSubmitting) return;
          if (nextOpen) {
            setErrors({});
            setSubmissionError("");
          }
          setOpen(nextOpen);
        }}
      >
        <DialogTrigger
          render={<Button variant="outline" aria-label={`Change ${label.toLowerCase()}`} />}
        >
          Change
        </DialogTrigger>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Change {label.toLowerCase()}</DialogTitle>
            <DialogDescription>
              {label === "Password"
                ? "Enter your current password and choose a new one."
                : `Enter your new ${label.toLowerCase()}.`}
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" noValidate method="post" onSubmit={handleSubmit}>
            {fields.map((field) => (
              <AuthField key={field.id} {...field} error={errors[field.id] ?? ""} />
            ))}
            {submissionError && (
              <p role="alert" className="text-sm text-rose-300">{submissionError}</p>
            )}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={isSubmitting} />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function AccountConfirmation({
  label,
  description,
  confirm,
  destructive = false,
}: {
  label: string;
  description: string;
  confirm: () => Promise<void>;
  destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    if (isPending) return;
    setError("");
    startTransition(async () => {
      try {
        await confirm();
      } catch (error) {
        unstable_rethrow(error);
        setError("Unable to complete your request. Please try again.");
      }
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isPending) return;
        if (nextOpen) setError("");
        setOpen(nextOpen);
      }}
    >
      <AlertDialogTrigger
        render={<Button variant={destructive ? "destructive" : "outline"} className="h-10" />}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-[calc(100%-2rem)]">
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={isPending}
            onClick={handleConfirm}
          >
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function AccountForm({
  username,
  email,
}: {
  username: string;
  email: string;
}) {
  return (
    <main className="landing-background grid flex-1 place-items-center px-5 py-12">
      <Card className="w-full max-w-md shadow-xl shadow-black/20 ring-primary/20 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
        <CardHeader>
          <CardTitle className="text-center text-2xl font-semibold">
            <h1>Your Account</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            <AccountDetail
              label="Username"
              value={username}
              fields={[{ id: "new-username", label: "New username", autoComplete: "username" }]}
              save={changeUsername}
            />
            <AccountDetail
              label="Email"
              value={email}
              fields={[{ id: "new-email", label: "New email", type: "email", autoComplete: "email" }]}
              save={changeEmail}
            />
            <AccountDetail
              label="Password"
              value="*****"
              save={changePassword}
              fields={[
                { id: "current-password", label: "Current password", type: "password", autoComplete: "current-password" },
                { id: "new-password", label: "New password", type: "password", autoComplete: "new-password" },
              ]}
            />
          </ul>

          <div className="mt-2 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
            <AccountConfirmation
              label="Log out"
              description="Are you sure you want to log out of this device?"
              confirm={confirmSignout}
            />
            <AccountConfirmation
              label="Delete account"
              description="Are you sure you want to permanently delete your account? This action cannot be undone."
              confirm={confirmAccountDeletion}
              destructive
            />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
