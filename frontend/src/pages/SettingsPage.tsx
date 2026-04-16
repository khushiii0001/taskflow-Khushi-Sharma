import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Settings</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Account and workspace preferences will live here.
        </p>
      </div>
      <Card className="border shadow-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" aria-hidden />
            <CardTitle className="text-lg">Placeholder</CardTitle>
          </div>
          <CardDescription>Profile, notifications, and theme options are not part of this release.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Use the sidebar to return to <strong>Projects</strong> or <strong>My Tasks</strong> to keep working.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
