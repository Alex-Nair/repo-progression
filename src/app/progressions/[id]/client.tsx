"use client";

import { Tabs } from "@base-ui/react/tabs";
import { Check, Circle, GitPullRequest, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { BoardMutationContext, CategoryDialog, ConfirmDialog, MemberDialog, PullRequestDialog, TaskDialog, useBoardSubmission } from "./dialogs";
import { mutateBoard } from "./actions";
import { displayColour, ProgressionIcon, type BoardChange, type BoardOperation, type Category, type Member, type Permissions, type Progression, type Task } from "./model";

const alphabetically = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });

const pullRequestStatus = {
  awaiting: { order: 0, label: "Awaiting status", style: "border-border" },
  accepted: { order: 1, label: "Accepted · merged", style: "border-emerald-500/40 bg-emerald-500/10" },
  rejected: { order: 2, label: "Rejected · closed without merging", style: "border-rose-500/40 bg-rose-500/10" },
};

function updateCategories(categories: Category[], change: Exclude<BoardChange, { kind: "member" | "reload" }>) {
  switch (change.kind) {
    case "category": {
      const previous = categories.find((category) => category.id === change.row.id);
      const category = { ...change.row, tasks: previous?.tasks ?? [] };
      return previous
        ? categories.map((item) => item.id === category.id ? category : item)
        : [...categories, category];
    }
    case "deleteCategory":
      return categories.filter((category) => category.id !== change.id);
    case "task": {
      const previous = categories.flatMap((category) => category.tasks).find((task) => task.id === change.row.id);
      const task = { ...change.row, pullRequests: previous?.pullRequests ?? [] };
      return categories.map((category) => {
        const remaining = category.tasks.filter((item) => item.id !== task.id);
        return { ...category, tasks: category.id === task.categoryId ? [...remaining, task] : remaining };
      });
    }
    case "deleteTask":
      return categories.map((category) => ({
        ...category, tasks: category.tasks.filter((task) => task.id !== change.id),
      }));
    case "pullRequest":
      return categories.map((category) => ({
        ...category,
        tasks: category.tasks.map((task) => task.id === change.row.taskId
          ? { ...task, pullRequests: [...task.pullRequests.filter((request) => request.id !== change.row.id), change.row] }
          : task),
      }));
    case "deletePullRequest":
      return categories.map((category) => ({
        ...category,
        tasks: category.tasks.map((task) => task.id === change.taskId
          ? { ...task, pullRequests: task.pullRequests.filter((request) => request.id !== change.id) }
          : task),
      }));
  }
}

function TaskDetails({
  task, categories, item, taskClass, permissions, viewerId,
}: { task: Task; categories: Category[]; item: string; taskClass: string; permissions: Permissions; viewerId: number }) {
  const StatusIcon = task.complete ? Check : Circle;
  const canReview = permissions.admin || permissions.review;
  const canEdit = canReview || (item === "Issue" && permissions.contribute);
  const completion = useBoardSubmission({ kind: "setComplete", id: task.id, complete: !task.complete });
  const requests = [...task.pullRequests].sort((a, b) =>
    pullRequestStatus[a.status].order - pullRequestStatus[b.status].order || alphabetically(a.name, b.name),
  );

  return (
    <Dialog open={completion.open} onOpenChange={completion.changeOpen}>
      <DialogTrigger className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-3 text-left text-sm font-medium shadow-sm transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${task.complete ? "bg-emerald-100 text-emerald-950" : taskClass}`}>
        <ProgressionIcon name={task.icon} className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 flex-1 wrap-anywhere">{task.name}</span>
        {task.complete && <Check aria-label="Complete" className="mt-0.5 size-4 shrink-0" />}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-6">
          <DialogTitle className="flex items-start gap-2 text-lg wrap-anywhere">
            <ProgressionIcon name={task.icon} className="size-5 shrink-0" />
            {task.name}
          </DialogTitle>
          <DialogDescription className="whitespace-pre-wrap wrap-anywhere">
            {task.description || "No description provided."}
          </DialogDescription>
        </DialogHeader>
        <p className={`flex items-center gap-2 text-sm ${task.complete ? "text-emerald-300" : "text-muted-foreground"}`}>
          <StatusIcon aria-hidden className="size-4" /> {task.complete ? "Complete" : "Incomplete"}
        </p>

        <section className="grid gap-3 border-t border-border pt-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <GitPullRequest aria-hidden className="size-4" /> Pull requests
          </h3>
          {requests.length ? (
            <ul className="grid gap-2">
              {requests.map((request) => (
                <li key={request.id} className={`grid gap-1 rounded-lg border p-3 ${pullRequestStatus[request.status].style}`}>
                  <p className="font-medium wrap-anywhere">{request.name}</p>
                  <p className="text-xs text-muted-foreground">{pullRequestStatus[request.status].label}</p>
                  {request.description && <p className="wrap-anywhere text-muted-foreground">{request.description}</p>}
                  <a href={request.pullRequestLink} className="wrap-anywhere text-primary underline underline-offset-4">{request.pullRequestLink}</a>
                  {item === "Task" && (canReview || request.issuingUserId === viewerId) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <PullRequestDialog taskId={task.id} request={request}
                        trigger={<DialogTrigger render={<Button type="button" variant="outline" aria-label={`Edit pull request ${request.name}`} />}>Edit</DialogTrigger>}
                      />
                      <ConfirmDialog
                        operation={{ kind: "deletePullRequest", id: request.id }}
                        label="Delete Pull Request"
                        description={`Are you sure you want to remove ${request.name} from this task?`}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground">No pull requests yet.</p>}
          {item === "Task" && (permissions.admin || permissions.contribute) && (
            <PullRequestDialog taskId={task.id}
              trigger={<DialogTrigger render={<Button type="button" variant="outline" className="w-fit" />}>Add Pull Request</DialogTrigger>}
            />
          )}
        </section>

        {completion.errors.form && <p role="alert" className="text-sm text-rose-300">{completion.errors.form}</p>}
        <DialogFooter className="sm:flex-wrap">
          <DialogClose render={<Button type="button" variant="outline" />}>Close</DialogClose>
          {canReview && <Button type="button" variant="outline" disabled={completion.pending} onClick={() => completion.submit()}>{task.complete ? "Mark Incomplete" : "Mark Complete"}</Button>}
          {canEdit && <TaskDialog task={task} categories={categories} item={item}
            trigger={<DialogTrigger render={<Button type="button" />}>Edit</DialogTrigger>}
          />}
          {permissions.admin && <ConfirmDialog operation={{ kind: "deleteTask", id: task.id }} label={`Delete ${item}`} description={`Are you sure you want to delete ${task.name}?`} />}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Board({ categories, issue, permissions, viewerId }: {
  categories: Category[]; issue: boolean; permissions: Permissions; viewerId: number;
}) {
  const item = issue ? "Issue" : "Task";
  const visible = [...categories].sort((a, b) =>
    alphabetically(a.colour, b.colour) || alphabetically(a.name, b.name),
  );
  const canCreate = permissions.admin || (issue && permissions.contribute);

  return (
    <>
      {visible.length ? (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((category) => {
            const colour = displayColour(category.colour);
            const sortedTasks = [...category.tasks].sort((a, b) =>
              Number(a.complete) - Number(b.complete) || alphabetically(a.name, b.name),
            );
            return (
              <section key={category.id} className="min-w-0 rounded-xl border border-white/10 p-4 shadow-lg shadow-black/15"
                style={{ background: colour.background, color: colour.foreground }}>
                <header className="flex items-start gap-2.5">
                  <ProgressionIcon name={category.icon} className="mt-0.5 size-5 shrink-0" />
                  <h2 className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">{category.name}</h2>
                  {permissions.admin && (
                    <CategoryDialog category={category} item={item}
                      trigger={<DialogTrigger render={<Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit category ${category.name}`} />}>
                        <Pencil aria-hidden />
                      </DialogTrigger>}
                    />
                  )}
                </header>
                {category.description && <p className="mt-2 text-sm wrap-anywhere">{category.description}</p>}
                {sortedTasks.length ? (
                  <ul className="mt-4 grid gap-2">
                    {sortedTasks.map((task) => (
                      <li key={task.id}>
                        <TaskDetails task={task} categories={visible} item={item} taskClass={colour.task} permissions={permissions} viewerId={viewerId} />
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-4 text-sm">No {issue ? "issues" : "tasks"} yet.</p>}
              </section>
            );
          })}
        </div>
      ) : <p className="text-muted-foreground">No {item.toLowerCase()} categories yet.</p>}
      {(permissions.admin || canCreate) && (
        <div className="fixed right-4 bottom-4 z-20 flex max-w-[calc(100%-2rem)] flex-wrap justify-end gap-2 rounded-xl border border-border bg-card p-2 shadow-lg shadow-black/30 sm:right-8 sm:bottom-8">
          {permissions.admin && <CategoryDialog item={item}
            trigger={<DialogTrigger render={<Button type="button" variant="outline" className="h-10" />}>New {item} Category</DialogTrigger>}
          />}
          {canCreate && <TaskDialog categories={visible} item={item}
            trigger={<DialogTrigger disabled={!visible.length} render={<Button type="button" className="h-10" />}>
              <Plus aria-hidden /> New {item}
            </DialogTrigger>}
          />}
        </div>
      )}
    </>
  );
}

function Information({ progression, ownerName, members, admin }: {
  progression: Progression; ownerName: string; members: Record<number, Member>; admin: boolean;
}) {
  const sortedMembers = Object.entries(members).sort(([, a], [, b]) => alphabetically(a.username, b.username));

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <Card className="gap-3 p-5 sm:p-6">
        {progression.description && <p className="whitespace-pre-wrap wrap-anywhere text-muted-foreground">{progression.description}</p>}
        <dl className="grid gap-3">
          <div><dt className="font-medium">GitHub repository</dt>
            <dd><a href={progression.githubRepoLink} className="wrap-anywhere text-primary underline underline-offset-4">{progression.githubRepoLink}</a></dd>
          </div>
          <div><dt className="font-medium">Owner</dt><dd className="wrap-anywhere text-muted-foreground">{ownerName}</dd></div>
        </dl>
      </Card>
      <Card className="gap-3 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Members</h2>
        {sortedMembers.length ? <ul className="divide-y divide-border">
          {sortedMembers.map(([id, member]) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0 font-medium wrap-anywhere">{member.username}</span>
              {admin && <MemberDialog member={member} userId={Number(id)}
                trigger={<DialogTrigger render={<Button type="button" variant="outline" aria-label={`Edit permissions for ${member.username}`} />}>Edit permissions</DialogTrigger>}
              />}
            </li>
          ))}
        </ul> : <p className="text-muted-foreground">No members have been added.</p>}
      </Card>
      {admin && <MemberDialog
        trigger={<DialogTrigger render={<Button type="button" className="fixed right-4 bottom-4 z-20 h-10 shadow-lg shadow-black/30 sm:right-8 sm:bottom-8" />}>
          <Plus aria-hidden /> Add User
        </DialogTrigger>}
      />}
    </div>
  );
}

export default function ProgressionPageClient({ progression, categories, ownerName, members, permissions, viewerId }: {
  progression: Progression;
  categories: Category[];
  ownerName: string;
  members: Record<number, Member>;
  permissions: Permissions;
  viewerId: number;
}) {
  const [taskCategories, setTaskCategories] = useState(() => categories.filter((category) => !category.isIssue));
  const [issueCategories, setIssueCategories] = useState(() => categories.filter((category) => category.isIssue));
  const [information, setInformation] = useState(() => ({ progression, ownerName, members }));

  async function submitMutation(operation: BoardOperation, form: FormData) {
    const result = await mutateBoard(progression.id, operation, form);
    if ("errors" in result) return result.errors;

    const { change } = result;
    if (change.kind === "reload") {
      window.location.reload();
    } else if (change.kind === "member") {
      setInformation((current) => {
        const nextMembers = { ...current.members };
        if (change.member) nextMembers[change.id] = change.member;
        else delete nextMembers[change.id];
        return { ...current, members: nextMembers };
      });
    } else {
      const setCategories = change.isIssue ? setIssueCategories : setTaskCategories;
      setCategories((current) => updateCategories(current, change));
    }
  }

  return (
    <BoardMutationContext.Provider value={submitMutation}>
      <main className="landing-background flex flex-1 flex-col">
        <Tabs.Root defaultValue="tasks">
          <nav aria-label="Progression navigation" className="border-b border-border bg-card/85 px-4 sm:px-8">
            <Tabs.List aria-label="Progression sections" className="mx-auto flex max-w-7xl gap-1">
              {["Tasks", "Issues", "Information"].map((label) => (
                <Tabs.Tab key={label} value={label.toLowerCase()}
                  className="border-b-2 border-transparent px-3 py-4 text-sm font-medium text-muted-foreground outline-none hover:text-foreground data-active:border-primary data-active:text-primary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
                  {label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </nav>
          <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-36 sm:px-8">
            <h1 className="mb-6 text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">{information.progression.name}</h1>
            <Tabs.Panel value="tasks"><Board categories={taskCategories} issue={false} permissions={permissions} viewerId={viewerId} /></Tabs.Panel>
            <Tabs.Panel value="issues"><Board categories={issueCategories} issue permissions={permissions} viewerId={viewerId} /></Tabs.Panel>
            <Tabs.Panel value="information"><Information {...information} admin={permissions.admin} /></Tabs.Panel>
          </div>
        </Tabs.Root>
      </main>
    </BoardMutationContext.Provider>
  );
}
