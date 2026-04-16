import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Calendar, Loader2, Pencil, Plus, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskModal } from "@/components/TaskModal";
import { getProject } from "@/api/projects";
import { createTask, deleteTask, updateTask } from "@/api/tasks";
import type { Project, Task, TaskPriority, TaskStatus } from "@/types";
import { cn } from "@/lib/utils";

const columns: TaskStatus[] = ["todo", "in_progress", "done"];

const COLUMN_TITLE: Record<TaskStatus, string> = {
  todo: "TODO",
  in_progress: "IN PROGRESS",
  done: "DONE",
};

type ProjectDetailData = Project & { tasks: Task[] };

function formatDueDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function isOverdue(iso: string | null | undefined, status: TaskStatus): boolean {
  if (!iso || status === "done") return false;
  const d = new Date(iso);
  const today = new Date();
  d.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    high: "border-red-300 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200",
    medium:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200",
    low: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
        styles[priority],
      )}
    >
      {priority}
    </span>
  );
}

function statusTriggerClass(status: TaskStatus): string {
  const map: Record<TaskStatus, string> = {
    todo: "border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200/80 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100",
    in_progress:
      "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100/90 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-100",
    done: "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100/90 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100",
  };
  return cn("h-8 w-[148px] shrink-0 rounded-full border text-xs font-semibold shadow-sm", map[status]);
}

function ProjectDetailSkeleton() {
  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <Skeleton className="h-12 w-full max-w-2xl rounded-xl" />
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/30 px-4 py-4">
              <Skeleton className="h-5 w-28" />
            </CardHeader>
            <CardContent className="space-y-3 px-4 py-4">
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [quickAddCol, setQuickAddCol] = useState<TaskStatus | null>(null);
  const [quickTitle, setQuickTitle] = useState("");

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => getProject(projectId!),
    enabled: Boolean(projectId),
  });

  const filteredTasks = useMemo(() => {
    const raw = project?.tasks ?? [];
    return raw.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (assigneeFilter === "all") return true;
      if (assigneeFilter === "unassigned") return !t.assignee_id;
      return t.assignee_id === assigneeFilter;
    });
  }, [project?.tasks, statusFilter, assigneeFilter]);

  const grouped = useMemo(() => {
    const byStatus: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };
    for (const t of filteredTasks) {
      byStatus[t.status].push(t);
    }
    return byStatus;
  }, [filteredTasks]);

  const totalByStatus = useMemo(() => {
    const raw = project?.tasks ?? [];
    const acc: Record<TaskStatus, number> = { todo: 0, in_progress: 0, done: 0 };
    for (const t of raw) {
      acc[t.status]++;
    }
    return acc;
  }, [project?.tasks]);

  const assigneeOptions = useMemo(() => {
    if (!project?.tasks) return [];
    const ids = new Set<string>();
    for (const t of project.tasks) {
      if (t.assignee_id) ids.add(t.assignee_id);
    }
    return [...ids];
  }, [project?.tasks]);

  const members = useMemo(() => {
    if (!project) return [];
    const m = new Map<string, string>();
    m.set(project.owner_id, "Project owner");
    for (const t of project.tasks ?? []) {
      if (t.assignee_id) {
        const label =
          t.assignee_id === project.owner_id ? "Project owner" : `Member ${t.assignee_id.slice(0, 8)}…`;
        m.set(t.assignee_id, label);
      }
    }
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [project]);

  const updateStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      updateTask(taskId, { status }),
    onMutate: async ({ taskId, status }) => {
      if (!projectId) return {};
      const key = ["project", projectId] as const;
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ProjectDetailData>(key);
      queryClient.setQueryData<ProjectDetailData>(key, (old) => {
        if (!old?.tasks) return old;
        return {
          ...old,
          tasks: old.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
        };
      });
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (projectId && ctx?.previous) {
        queryClient.setQueryData(["project", projectId], ctx.previous);
      }
    },
    onSettled: () => {
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      }
    },
  });

  const quickCreateMutation = useMutation({
    mutationFn: ({ title, status }: { title: string; status: TaskStatus }) =>
      createTask(projectId!, {
        title,
        description: null,
        status,
        priority: "medium",
        assignee_id: null,
        due_date: null,
      }),
    onSuccess: () => {
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      }
      setQuickAddCol(null);
      setQuickTitle("");
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      }
    },
  });

  if (!projectId) {
    return <p className="text-sm text-muted-foreground">Invalid project.</p>;
  }

  if (isLoading) {
    return <ProjectDetailSkeleton />;
  }

  if (error || !project) {
    return (
      <Card className="border-destructive/30 bg-destructive/5 shadow-sm">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-destructive">Could not load project</CardTitle>
          <p className="text-sm text-muted-foreground">
            Check your connection or try again from the project list.
          </p>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" asChild>
            <Link to="/projects">Back to projects</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasNoTasks = (project.tasks?.length ?? 0) === 0;
  const hasNoFiltered = filteredTasks.length === 0 && !hasNoTasks;

  function assigneeName(task: Task): string {
    if (!task.assignee_id) return "Unassigned";
    return members.find((m) => m.id === task.assignee_id)?.name ?? `${task.assignee_id.slice(0, 8)}…`;
  }

  function closeTaskModal() {
    setTaskModalOpen(false);
    setEditingTask(null);
  }

  function openCreateTask() {
    setEditingTask(null);
    setTaskModalOpen(true);
  }

  function submitQuickAdd(col: TaskStatus) {
    const t = quickTitle.trim();
    if (!t || quickCreateMutation.isPending) return;
    quickCreateMutation.mutate({ title: t, status: col });
  }

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-10">
        <Button
          variant="ghost"
          className="h-auto w-fit px-0 text-muted-foreground transition-colors hover:text-foreground"
          asChild
        >
          <Link to="/projects">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
            Back to projects
          </Link>
        </Button>

        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          <div className="min-w-0 space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{project.name}</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {project.description?.trim() || "No description yet — add one when you edit the project."}
            </p>
          </div>
          <Button
            type="button"
            className="h-11 shrink-0 px-6 font-semibold shadow-md transition-shadow hover:shadow-lg"
            onClick={openCreateTask}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add task
          </Button>
        </div>
      </div>

      {!hasNoTasks ? (
        <div
          className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-muted/40 px-4 py-3 text-sm font-semibold text-foreground shadow-sm sm:px-5"
          aria-label="Task counts by status"
        >
          {columns.map((c) => (
            <span key={c} className="tabular-nums">
              {COLUMN_TITLE[c]} <span className="text-muted-foreground">({totalByStatus[c]})</span>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-5 rounded-xl border bg-muted/30 p-5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-10 sm:p-6">
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</span>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full bg-background shadow-sm sm:w-[200px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="todo">Todo</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Assignee</span>
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-full bg-background shadow-sm sm:w-[220px]">
              <SelectValue placeholder="Everyone" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {assigneeOptions.map((id) => (
                <SelectItem key={id} value={id}>
                  {id.slice(0, 8)}…
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasNoTasks ? (
        <Card className="border-2 border-dashed border-muted-foreground/25 bg-muted/20 shadow-sm">
          <CardHeader className="space-y-3 py-14 text-center">
            <CardTitle className="text-xl font-bold tracking-tight">No tasks yet</CardTitle>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              Start by adding your first task. You can track status, priority, assignees, and due dates.
            </p>
            <div className="pt-4">
              <Button type="button" size="lg" className="font-semibold shadow-md" onClick={openCreateTask}>
                <Plus className="h-4 w-4" aria-hidden />
                Add your first task
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : null}

      {hasNoFiltered ? (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 px-4 py-3 text-center text-sm text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-100">
          <p className="font-medium">No tasks match these filters</p>
          <p className="mt-1 text-xs text-muted-foreground">Try clearing filters or pick a different status or assignee.</p>
        </div>
      ) : null}

      {!hasNoTasks ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-6">
          {columns.map((col) => (
            <Card key={col} className="flex flex-col overflow-hidden rounded-xl border shadow-md transition-shadow hover:shadow-lg">
              <CardHeader className="border-b bg-muted/30 px-4 py-4 sm:px-5">
                <CardTitle className="text-sm font-bold tracking-wide text-foreground">
                  {COLUMN_TITLE[col]}{" "}
                  <span className="font-semibold text-muted-foreground">({grouped[col].length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 px-4 pb-5 pt-5 sm:px-5">
                {grouped[col].length === 0 ? (
                  <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20 px-3 py-8 text-center">
                    <p className="text-sm font-medium text-muted-foreground">No tasks here</p>
                    <p className="mt-1 text-xs text-muted-foreground/90">
                      {statusFilter !== "all" || assigneeFilter !== "all"
                        ? "Some tasks may be hidden by filters."
                        : "Add a task below to get started."}
                    </p>
                  </div>
                ) : (
                  grouped[col].map((t) => {
                    const overdue = isOverdue(t.due_date, t.status);
                    return (
                      <div
                        key={t.id}
                        className="group flex flex-col gap-4 rounded-xl border bg-card px-4 py-4 text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="text-base font-bold leading-snug text-foreground">{t.title}</div>
                            {t.description ? (
                              <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">{t.description}</p>
                            ) : null}
                          </div>
                          <Select
                            value={t.status}
                            onValueChange={(v) =>
                              updateStatusMutation.mutate({
                                taskId: t.id,
                                status: v as TaskStatus,
                              })
                            }
                            disabled={updateStatusMutation.isPending}
                          >
                            <SelectTrigger className={cn(statusTriggerClass(t.status), "[&>svg]:opacity-70")}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                              <SelectItem value="todo">Todo</SelectItem>
                              <SelectItem value="in_progress">In progress</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <PriorityBadge priority={t.priority} />
                          {formatDueDate(t.due_date) ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 text-xs font-medium",
                                overdue ? "text-destructive" : "text-muted-foreground",
                              )}
                            >
                              <Calendar className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                              {overdue ? "Overdue · " : null}
                              {formatDueDate(t.due_date)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">No due date</span>
                          )}
                        </div>

                        {t.assignee_id ? (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <User className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                            <span>{assigneeName(t)}</span>
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground/80">Unassigned</div>
                        )}

                        <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 shrink-0 shadow-sm transition-colors hover:bg-accent"
                            aria-label="Edit task"
                            onClick={() => {
                              setEditingTask(t);
                              setTaskModalOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="h-9 w-9 shrink-0 shadow-sm"
                            aria-label="Delete task"
                            disabled={deleteTaskMutation.isPending}
                            onClick={() => {
                              if (window.confirm("Delete this task? This cannot be undone.")) {
                                deleteTaskMutation.mutate(t.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}

                <div className="mt-auto border-t border-border pt-4">
                  {quickAddCol === col ? (
                    <div className="flex flex-col gap-2">
                      <Input
                        autoFocus
                        placeholder="Task title — press Enter"
                        value={quickTitle}
                        disabled={quickCreateMutation.isPending}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        className="h-10 bg-background shadow-sm"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setQuickAddCol(null);
                            setQuickTitle("");
                          }
                          if (e.key === "Enter") {
                            e.preventDefault();
                            submitQuickAdd(col);
                          }
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={quickCreateMutation.isPending || !quickTitle.trim()}
                          onClick={() => submitQuickAdd(col)}
                        >
                          {quickCreateMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            "Add"
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setQuickAddCol(null);
                            setQuickTitle("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-dashed font-medium shadow-sm transition-colors hover:bg-accent"
                      onClick={() => {
                        setQuickAddCol(col);
                        setQuickTitle("");
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4 opacity-70" aria-hidden />
                      Add task
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <TaskModal
        open={taskModalOpen}
        projectId={projectId}
        task={editingTask ?? undefined}
        members={members}
        onClose={closeTaskModal}
      />
    </div>
  );
}
