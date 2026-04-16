import { apiFetch } from "./client";
import type { Task, TaskPriority, TaskStatus } from "@/types";

export type TaskListFilters = {
  status?: string;
  assignee?: string;
};

export async function listTasks(projectId: string, filters?: TaskListFilters): Promise<Task[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.assignee) params.set("assignee", filters.assignee);
  const qs = params.toString();
  const path = qs
    ? `/api/projects/${projectId}/tasks?${qs}`
    : `/api/projects/${projectId}/tasks`;
  return apiFetch<Task[]>(path);
}

export async function createTask(
  projectId: string,
  input: {
    title: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    assignee_id?: string | null;
    due_date?: string | null;
  },
): Promise<Task> {
  return apiFetch<Task>(`/api/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateTask(
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    assignee_id?: string | null;
    due_date?: string | null;
  },
): Promise<Task> {
  return apiFetch<Task>(`/api/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteTask(taskId: string): Promise<void> {
  await apiFetch<void>(`/api/tasks/${taskId}`, {
    method: "DELETE",
  });
}
