import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { createProject, listProjects } from "@/api/projects";
import { Link } from "react-router-dom";

function formatCreatedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function ProjectCardSkeleton() {
  return (
    <Card className="h-full rounded-xl border shadow-sm">
      <CardHeader className="space-y-3 p-5 sm:p-6">
        <Skeleton className="h-6 w-2/3 rounded-md" />
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-3 w-24 rounded-md" />
      </CardHeader>
    </Card>
  );
}

export default function ProjectsList() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["projects"],
    queryFn: () => listProjects(),
  });
  const projects = data ?? [];

  const createMutation = useMutation({
    mutationFn: (input: { name: string; description?: string | null }) => createProject(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setCreateOpen(false);
      setName("");
      setDescription("");
    },
  });

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2.5">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Projects</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Organize work into projects and track tasks with clarity.
          </p>
        </div>
        <Button
          type="button"
          className="h-11 shrink-0 px-6 font-semibold shadow-md transition-shadow hover:shadow-lg"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="h-4 w-4" aria-hidden />
          New project
        </Button>
      </div>

      {error ? (
        <Card className="border-destructive/40 bg-destructive/5 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-destructive">Could not load projects</CardTitle>
            <CardDescription>Try signing in again or refresh the page.</CardDescription>
          </CardHeader>
        </Card>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProjectCardSkeleton key={i} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card className="border-2 border-dashed border-muted-foreground/25 bg-muted/20 shadow-sm">
          <CardHeader className="space-y-3 py-14 text-center">
            <CardTitle className="text-xl font-bold tracking-tight">No projects yet</CardTitle>
            <CardDescription className="mx-auto max-w-md pt-1 text-base">
              Start by adding your first project — then create tasks and invite your workflow.
            </CardDescription>
            <div className="pt-6">
              <Button type="button" size="lg" className="font-semibold shadow-md" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden />
                Create project
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Link
              key={p.id}
              to={`/projects/${p.id}`}
              className="group block h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Card className="h-full rounded-xl border bg-card shadow-md transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
                <CardHeader className="space-y-3 p-5 sm:p-6">
                  <CardTitle className="text-lg font-bold leading-snug transition-colors group-hover:text-primary">
                    {p.name}
                  </CardTitle>
                  {p.description ? (
                    <CardDescription className="line-clamp-2 text-sm leading-relaxed">{p.description}</CardDescription>
                  ) : (
                    <CardDescription className="text-sm leading-relaxed text-muted-foreground">No description</CardDescription>
                  )}
                  <p className="text-xs text-muted-foreground/90">Created {formatCreatedAt(p.created_at)}</p>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-1">
            {createMutation.isError ? (
              <p className="text-sm text-destructive">Could not create project.</p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="proj-name">Name</Label>
              <Input
                id="proj-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Product launch"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-desc">Description</Label>
              <Input
                id="proj-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => {
                createMutation.mutate({
                  name: name.trim(),
                  description: description.trim() || null,
                });
              }}
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Creating…
                </>
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
