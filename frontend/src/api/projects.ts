import { apiFetch } from "./client";
import type { Project, Task } from "@/types";

export async function listProjects(): Promise<Project[]> {
  return apiFetch<Project[]>("/api/projects");
}

export async function createProject(input: {
  name: string;
  description?: string | null;
}): Promise<Project> {
  return apiFetch<Project>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getProject(projectId: string): Promise<Project & { tasks: Task[] }> {
  return apiFetch<Project & { tasks: Task[] }>(`/api/projects/${projectId}`);
}

export async function updateProject(
  projectId: string,
  input: { name?: string; description?: string | null },
): Promise<Project> {
  return apiFetch<Project>(`/api/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteProject(projectId: string): Promise<void> {
  await apiFetch<void>(`/api/projects/${projectId}`, {
    method: "DELETE",
  });
}
