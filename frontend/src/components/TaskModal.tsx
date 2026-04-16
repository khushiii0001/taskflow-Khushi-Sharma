import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createTask, updateTask } from "@/api/tasks";
import type { Task, TaskPriority, TaskStatus } from "@/types";

export type MemberOption = {
  id: string;
  name: string;
};

export type TaskModalProps = {
  /** Required when creating a task */
  projectId?: string;
  /** When set, the modal edits this task */
  task?: Task | null;
  /** Project members for assignee dropdown (owner + collaborators once you add them) */
  members: MemberOption[];
  open: boolean;
  onClose: () => void;
};

const statuses: TaskStatus[] = ["todo", "in_progress", "done"];
const priorities: TaskPriority[] = ["low", "medium", "high"];

export function TaskModal({ projectId, task, members, open, onClose }: TaskModalProps) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(task);
  const [title, setTitle] = useState(() => task?.title ?? "");
  const [description, setDescription] = useState(() => task?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(() => task?.status ?? "todo");
  const [priority, setPriority] = useState<TaskPriority>(() => task?.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState<string | "none">(() =>
    task?.assignee_id ?? "none",
  );
  const [dueDate, setDueDate] = useState(() =>
    task?.due_date ? task.due_date.slice(0, 10) : "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const resolvedProjectId = useMemo(() => task?.project_id ?? projectId, [task, projectId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        assignee_id: assigneeId === "none" ? null : assigneeId,
        due_date: dueDate ? dueDate : null,
      };
      if (isEdit && task) {
        return updateTask(task.id, payload);
      }
      if (!resolvedProjectId) throw new Error("Missing project");
      return createTask(resolvedProjectId, payload);
    },
    onSuccess: () => {
      if (resolvedProjectId) {
        queryClient.invalidateQueries({ queryKey: ["project", resolvedProjectId] });
      }
      onClose();
    },
  });

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setStatus(task?.status ?? "todo");
    setPriority(task?.priority ?? "medium");
    setAssigneeId(task?.assignee_id ?? "none");
    setDueDate(task?.due_date ? task.due_date.slice(0, 10) : "");
    setErrors({});
  }, [open, task]);

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Title is required";
    if (!isEdit && !resolvedProjectId) next.project = "Missing project";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    saveMutation.mutate();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit task" : "New task"}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-5 py-1">
            {saveMutation.isError ? (
              <p className="text-sm text-destructive">Could not save task. Try again.</p>
            ) : null}
            {errors.project ? (
              <p className="text-sm text-destructive">{errors.project}</p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="task-title">Title</Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={!!errors.title}
                className={errors.title ? "border-destructive shadow-sm" : "shadow-sm"}
              />
              {errors.title ? <p className="text-xs text-destructive">{errors.title}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-desc">Description</Label>
              <Textarea
                id="task-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional"
                rows={4}
                className="shadow-sm"
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger className="shadow-sm">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                <SelectTrigger className="shadow-sm">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Assignee</Label>
              <Select
                value={assigneeId}
                onValueChange={(v) => setAssigneeId(v as string | "none")}
              >
                <SelectTrigger className="shadow-sm">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="shadow-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 pt-2 sm:gap-0">
            <Button type="button" variant="outline" className="shadow-sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="min-w-[5.5rem] font-medium shadow-sm" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving…" : isEdit ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
