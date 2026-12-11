"use client";

import { Select } from "@base-ui/react/select";
import { Switch } from "@base-ui/react/switch";
import { Check, ChevronDown } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { createContext, useContext, useId, useState, useTransition, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { colours, icons, type BoardErrors, type BoardOperation, type Category, type Member, type Task } from "./model";

const popupClass = "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg";
const inputClass = "w-full rounded-lg border border-input bg-background/50 px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-rose-400 sm:text-sm";

type Option = { value: string; label: string; preview?: ReactNode };
type Field =
  | { name: string; label: string; kind: "text" | "textarea"; value?: string }
  | { name: string; label: string; kind: "select"; value?: string; options: Option[]; placeholder: string }
  | { name: string; label: string; kind: "switch"; checked: boolean; disabled?: boolean };

const iconOptions: Option[] = [
  { value: "", label: "No icon" },
  ...Object.entries(icons).map(([value, Icon]) => ({
    value,
    label: value.replaceAll("-", " "),
    preview: <Icon aria-hidden className="size-4 shrink-0" />,
  })),
];

const colourOptions: Option[] = Object.entries(colours).map(([value, colour]) => ({
  value,
  label: value,
  preview: <span aria-hidden className="size-4 shrink-0 rounded-full border border-white/20" style={{ background: colour.background }} />,
}));

function EditField({ field, error }: { field: Field; error?: string }) {
  const id = useId();
  const a11y = { "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined };

  return (
    <div className="grid min-w-0 gap-2">
      <div className={field.kind === "switch" ? "flex items-center justify-between gap-4" : "grid gap-2"}>
        <label htmlFor={id} className="font-medium">{field.label}</label>
        {field.kind === "select" ? (
          <Select.Root name={field.name} defaultValue={field.value ?? null} items={field.options}>
            <Select.Trigger id={id} {...a11y} className={`${inputClass} flex h-10 items-center justify-between gap-2 text-left`}>
              <Select.Value placeholder={field.placeholder} className="truncate" />
              <Select.Icon><ChevronDown aria-hidden className="size-4" /></Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-[70]">
                <Select.Popup className="max-h-[min(16rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-xl">
                  <Select.List>
                    {field.options.map(({ value, label, preview }) => (
                      <Select.Item key={value} value={value} className="flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 capitalize outline-none data-highlighted:bg-muted">
                        {preview}
                        <Select.ItemText className="flex-1">{label}</Select.ItemText>
                        <Select.ItemIndicator><Check aria-hidden className="size-4" /></Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        ) : field.kind === "switch" ? (
          <Switch.Root id={id} name={field.name} defaultChecked={field.checked} disabled={field.disabled} {...a11y}
            className="group flex h-6 w-11 shrink-0 items-center rounded-full border border-input bg-muted p-0.5 outline-none data-checked:bg-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45">
            <Switch.Thumb className="size-4 rounded-full bg-foreground transition-transform group-data-checked:translate-x-5 group-data-checked:bg-primary-foreground" />
          </Switch.Root>
        ) : field.kind === "textarea" ? (
          <textarea id={id} name={field.name} defaultValue={field.value} {...a11y} className={`${inputClass} field-sizing-content min-h-24 resize-none py-2`} />
        ) : (
          <input id={id} name={field.name} defaultValue={field.value} {...a11y} className={`${inputClass} h-10`} />
        )}
      </div>
      <p id={`${id}-error`} aria-live="polite" className="text-sm text-rose-300 empty:hidden">{error}</p>
    </div>
  );
}

export const BoardMutationContext = createContext<
  (operation: BoardOperation, form: FormData) => Promise<BoardErrors | undefined>
>(async () => ({ form: "This action is unavailable." }));

export function useBoardSubmission(operation: BoardOperation) {
  const mutate = useContext(BoardMutationContext);
  const [errors, setErrors] = useState<BoardErrors>({});
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function changeOpen(next: boolean) {
    if (pending) return;
    if (next) setErrors({});
    setOpen(next);
  }

  function submit(form = new FormData()) {
    if (pending) return;
    setErrors({});
    startTransition(async () => {
      try {
        const result = await mutate(operation, form);
        if (result) setErrors(result);
        else setOpen(false);
      } catch (error) {
        unstable_rethrow(error);
        setErrors({ form: "Unable to complete this action. Please try again." });
      }
    });
  }

  return { open, changeOpen, errors, pending, submit };
}

export function ConfirmDialog({ label, description, operation }: { label: string; description: string; operation: BoardOperation }) {
  const dialog = useBoardSubmission(operation);
  return (
    <AlertDialog open={dialog.open} onOpenChange={dialog.changeOpen}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" />}>{label}</AlertDialogTrigger>
      <AlertDialogContent className="max-w-[calc(100%-2rem)]">
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {dialog.errors.form && <p role="alert" className="text-sm text-rose-300">{dialog.errors.form}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={dialog.pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction type="button" variant="destructive" disabled={dialog.pending} onClick={() => dialog.submit()}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function BoardFormDialog({
  trigger, title, description, submit, fields, extra, operation,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  submit: string;
  fields: Field[];
  extra?: ReactNode;
  operation: BoardOperation;
}) {
  const formId = useId();
  const dialog = useBoardSubmission(operation);

  return (
    <Dialog open={dialog.open} onOpenChange={dialog.changeOpen}>
      {trigger}
      <DialogContent className={popupClass} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form id={formId} className="grid gap-4" method="post" noValidate onSubmit={(event) => {
          event.preventDefault();
          dialog.submit(new FormData(event.currentTarget));
        }}>
          <fieldset disabled={dialog.pending} className="grid gap-4">
            {fields.map((field) => <EditField key={field.name} field={field} error={dialog.errors[field.name]} />)}
          </fieldset>
          {dialog.errors.form && <p role="alert" className="text-sm text-rose-300">{dialog.errors.form}</p>}
        </form>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" disabled={dialog.pending} />}>Cancel</DialogClose>
          {extra}
          <Button type="submit" form={formId} disabled={dialog.pending}>{submit}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CategoryDialog({ trigger, category, item }: { trigger: ReactNode; category?: Category; item: string }) {
  const label = `${item.toLowerCase()} category`;
  return (
    <BoardFormDialog
      trigger={trigger}
      operation={{ kind: "saveCategory", id: category?.id, isIssue: item === "Issue" }}
      title={category ? `Edit ${label}` : `New ${label}`}
      description={category ? "Update the category details." : "Give the category a name and choose how it appears."}
      submit={category ? "Edit" : "Create"}
      fields={[
        { name: "name", label: "Name", kind: "text", value: category?.name },
        { name: "description", label: "Description", kind: "textarea", value: category?.description },
        { name: "colour", label: "Colour", kind: "select", value: category?.colour, options: colourOptions, placeholder: "Choose a colour" },
        { name: "icon", label: "Icon", kind: "select", value: category?.icon ?? "", options: iconOptions, placeholder: "Choose an icon" },
      ]}
      extra={category && <ConfirmDialog operation={{ kind: "deleteCategory", id: category.id }} label="Delete Category" description={`Are you sure you want to delete ${category.name} and its contents?`} />}
    />
  );
}

export function TaskDialog({ trigger, task, categories, item }: { trigger: ReactNode; task?: Task; categories: Category[]; item: string }) {
  return (
    <BoardFormDialog
      trigger={trigger}
      operation={{ kind: "saveTask", id: task?.id, isIssue: item === "Issue" }}
      title={`${task ? "Edit" : "New"} ${item.toLowerCase()}`}
      description={task ? "Update the details or move it to another category." : "Enter the details and choose a category."}
      submit={task ? "Edit" : "Create"}
      fields={[
        { name: "name", label: "Name", kind: "text", value: task?.name },
        { name: "description", label: "Description", kind: "textarea", value: task?.description },
        { name: "icon", label: "Icon", kind: "select", value: task?.icon ?? "", options: iconOptions, placeholder: "Choose an icon" },
        { name: "categoryId", label: "Category", kind: "select", value: task && String(task.categoryId), options: categories.map(({ id, name }) => ({ value: String(id), label: name })), placeholder: "Choose a category" },
      ]}
    />
  );
}

export function PullRequestDialog({ trigger, taskId, request }: {
  trigger: ReactNode;
  taskId: number;
  request?: Task["pullRequests"][number];
}) {
  return (
    <BoardFormDialog
      trigger={trigger}
      operation={request ? { kind: "editPullRequest", id: request.id } : { kind: "addPullRequest", id: taskId }}
      title={request ? "Edit Pull Request" : "Add Pull Request"}
      description={request ? "Update the details of this pull request." : "Enter the details of the pull request for this task."}
      submit={request ? "Save changes" : "Add Pull Request"}
      fields={[
        { name: "name", label: "Name", kind: "text", value: request?.name },
        { name: "description", label: "Description", kind: "textarea", value: request?.description },
        { name: "pullRequestLink", label: "Pull request URL", kind: "text", value: request?.pullRequestLink },
      ]}
    />
  );
}

export function MemberDialog({ trigger, member, userId }: { trigger: ReactNode; member?: Member; userId?: number }) {
  const fields: Field[] = [
    { name: "readAccess", label: "Read access", kind: "switch", checked: true, disabled: true },
    { name: "contributeAccess", label: "Contribute access", kind: "switch", checked: member?.contributeAccess ?? false },
    { name: "reviewAccess", label: "Review access", kind: "switch", checked: member?.reviewAccess ?? false },
    { name: "administratorAccess", label: "Admin privileges", kind: "switch", checked: member?.administratorAccess ?? false },
  ];
  if (!member) fields.unshift({ name: "username", label: "Username", kind: "text" });

  return (
    <BoardFormDialog
      trigger={trigger}
      operation={{ kind: "saveMember", id: userId }}
      title={member ? `Edit permissions for ${member.username}` : "Add User"}
      description={member ? "Choose the access this user has in the progression." : "Enter a username and choose their access."}
      submit={member ? "Edit" : "Add User"}
      fields={fields}
      extra={member && userId !== undefined && <ConfirmDialog operation={{ kind: "removeMember", id: userId }} label="Remove" description={`Are you sure you want to remove ${member.username} from this progression?`} />}
    />
  );
}
