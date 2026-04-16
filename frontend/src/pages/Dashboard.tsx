import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LayoutDashboard } from "lucide-react";

export default function Dashboard() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Dashboard</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Overview and metrics will appear here in a future iteration.
        </p>
      </div>
      <Card className="border shadow-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <LayoutDashboard className="h-5 w-5 text-muted-foreground" aria-hidden />
            <CardTitle className="text-lg">Coming soon</CardTitle>
          </div>
          <CardDescription>
            Plan for charts: tasks completed over time, workload by assignee, and project health at a glance.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {["This week", "Overdue", "Completed"].map((label) => (
              <div
                key={label}
                className="rounded-lg border bg-muted/40 px-4 py-6 text-center shadow-sm"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-muted-foreground/50">—</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
