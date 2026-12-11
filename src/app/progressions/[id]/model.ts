import {
  Archive, BookOpen, Bug, Check, ClipboardList, Code, Database, FileText,
  Flag, Folder, GitPullRequest, Globe, Hammer, Layers, Lock, Rocket,
  Search, Settings, Shield, Sparkles,
} from "lucide-react";
import { createElement } from "react";
import type { progressions, pullRequests, taskCategories, tasks, userAccess, users } from "@/db/schema";
import type { PullRequestStatus } from "./github";

export type Progression = typeof progressions.$inferSelect;
export type Task = typeof tasks.$inferSelect & {
  pullRequests: (typeof pullRequests.$inferSelect & { status: PullRequestStatus })[];
};
export type Category = typeof taskCategories.$inferSelect & { tasks: Task[] };
export type Member = Pick<typeof users.$inferSelect, "username"> &
  Pick<typeof userAccess.$inferSelect, "readAccess" | "contributeAccess" | "reviewAccess" | "administratorAccess">;
export type Permissions = { contribute: boolean; review: boolean; admin: boolean };

export const colours = {
  blue: { background: "#183454", foreground: "#eef6ff", task: "bg-slate-50 text-slate-950" },
  cyan: { background: "#a5e5ee", foreground: "#102b32", task: "bg-slate-950 text-slate-50" },
  green: { background: "#21503f", foreground: "#effdf5", task: "bg-slate-50 text-slate-950" },
  orange: { background: "#ffd1a7", foreground: "#402308", task: "bg-slate-950 text-slate-50" },
  purple: { background: "#3b2860", foreground: "#f9f2ff", task: "bg-slate-50 text-slate-950" },
  red: { background: "#642942", foreground: "#fff1f5", task: "bg-slate-50 text-slate-950" },
  yellow: { background: "#f6dc85", foreground: "#332700", task: "bg-slate-950 text-slate-50" },
};

export const icons = {
  archive: Archive, book: BookOpen, bug: Bug, check: Check, clipboard: ClipboardList,
  code: Code, database: Database, file: FileText, flag: Flag, folder: Folder,
  "pull-request": GitPullRequest, globe: Globe, hammer: Hammer, layers: Layers,
  lock: Lock, rocket: Rocket, search: Search, settings: Settings, shield: Shield,
  sparkles: Sparkles,
};

export function ProgressionIcon({ name, className }: { name: string; className: string }) {
  if (!Object.hasOwn(icons, name)) return null;
  return createElement(icons[name as keyof typeof icons], { "aria-hidden": true, className });
}

export function displayColour(name: string) {
  return Object.hasOwn(colours, name) ? colours[name as keyof typeof colours] : colours.purple;
}

export type BoardOperation =
  | { kind: "saveCategory"; isIssue: boolean; id?: number }
  | { kind: "saveTask"; isIssue: boolean; id?: number }
  | { kind: "deleteCategory" | "deleteTask" | "addPullRequest" | "editPullRequest" | "deletePullRequest" | "removeMember"; id: number }
  | { kind: "setComplete"; id: number; complete: boolean }
  | { kind: "saveMember"; id?: number };

export type BoardChange =
  | { kind: "category"; isIssue: boolean; row: Omit<Category, "tasks"> }
  | { kind: "task"; isIssue: boolean; row: Omit<Task, "pullRequests"> }
  | { kind: "deleteCategory" | "deleteTask"; isIssue: boolean; id: number }
  | { kind: "pullRequest"; isIssue: boolean; row: Task["pullRequests"][number] }
  | { kind: "deletePullRequest"; isIssue: boolean; id: number; taskId: number }
  | { kind: "member"; id: number; member: Member | null }
  | { kind: "reload" };

export type BoardErrors = Partial<Record<string, string>>;
