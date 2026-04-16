import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ChevronRight, ListChecks } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { listProjects } from "@/api/projects";
import { listTasks } from "@/api/tasks";
import { useAuth } from "@/store/auth";
import type { Task } from "@/types";
import { cn } from "@/lib/utils";

function priorityClass(p: Task["priority"]): string {
  const map = {
    high: "border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/40",
    medium: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40",
    low: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40",
  };
  return map[p];
}

export default function MyTasks() {
  const { user } = useAuth();
  const userId = user?.id;

  const { data: projects, isLoading: loadingProjects, error } = useQuery({
    queryKey: ["projects"],
    queryFn: () => listProjects(),
  });

  const projectList = projects ?? [];

  const taskQueries = useQueries({
    queries: projectList.map((p) => ({
      queryKey: ["tasks", p.id, "assignee", userId] as const,
      queryFn: () => listTasks(p.id, { assignee: userId! }),
      enabled: Boolean(userId && projectList.length > 0),
    })),
  });

  const loadingTasks = taskQueries.some((q) => q.isLoading);
  const taskError = taskQueries.some((q) => q.isError);

  const rows: { task: Task; projectName: string; projectId: string }[] = [];
  projectList.forEach((p, i) => {
    const data = taskQueries[i]?.data;
    if (!data) return;
    for (const task of data) {
      rows.push({ task, projectName: p.name, projectId: p.id });
    }
  });

  if (!userId) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Sign in to see tasks assigned to you.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">My Tasks</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Tasks assigned to you across all projects (same filter as the assignee filter on a project).
        </p>
      </div>

      {error ? (
        <Card className="border-destructive/40 bg-destructive/5 shadow-md">
          <CardHeader>
            <CardTitle className="text-lg text-destructive">Could not load projects</CardTitle>
            <CardDescription>Try refreshing or go back to Projects.</CardDescription>
          </CardHeader>
        </Card>
      ) : loadingProjects || (projectList.length > 0 && loadingTasks) ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : taskError ? (
        <p className="text-sm text-destructive">Could not load some tasks. Try again.</p>
      ) : projectList.length === 0 ? (
        <Card className="border-dashed border-2 shadow-md">
          <CardHeader className="py-12 text-center">
            <ListChecks className="mx-auto h-10 w-10 text-muted-foreground/60" aria-hidden />
            <CardTitle className="pt-4 text-lg">No projects yet</CardTitle>
            <CardDescription>Create a project first — then assign tasks to yourself.</CardDescription>
            <Link
              to="/projects"
              className="mt-4 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Go to Projects
            </Link>
          </CardHeader>
        </Card>
      ) : rows.length === 0 ? (
        <Card className="border shadow-md">
          <CardHeader>
            <CardTitle className="text-lg">No assigned tasks</CardTitle>
            <CardDescription>
              You don&apos;t have tasks assigned to you yet. Open a project and set yourself as assignee, or create a
              new task.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ task, projectName, projectId }) => (
            <li key={task.id}>
              <Link
                to={`/projects/${projectId}`}
                className="group flex items-stretch gap-4 rounded-xl border bg-card p-4 shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
                        priorityClass(task.priority),
                      )}
                    >
                      {task.priority}
                    </span>
                    <span
                      className={cn(
                        "inline-flex rounded-md border px-2 py-0.5 text-xs font-medium capitalize",
                        task.status === "done"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : task.status === "in_progress"
                            ? "border-sky-200 bg-sky-50 text-sky-900"
                            : "border-slate-200 bg-slate-50 text-slate-800",
                      )}
                    >
                      {task.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="font-semibold text-foreground">{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground/80">{projectName}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center self-center">
                  <ChevronRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
