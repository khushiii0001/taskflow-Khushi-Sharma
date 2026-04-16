import { Link, useLocation } from "react-router-dom";
import {
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const nav = [
  { to: "/projects", label: "Projects", icon: FolderKanban, match: (p: string) => p === "/projects" || p.startsWith("/projects/") },
  { to: "/my-tasks", label: "My Tasks", icon: ListChecks, match: (p: string) => p === "/my-tasks" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/dashboard" },
  { to: "/settings", label: "Settings", icon: Settings, match: (p: string) => p === "/settings" },
] as const;

type SidebarProps = {
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { pathname } = useLocation();

  const linkClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
      active
        ? "bg-primary/10 text-primary shadow-sm"
        : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
    );

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-background/80 backdrop-blur-sm transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-hidden={!mobileOpen}
        onClick={onCloseMobile}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[240px] shrink-0 flex-col border-r bg-muted/30 shadow-sm transition-transform duration-200 ease-out md:static md:z-auto md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b px-4 md:h-16">
          <Link
            to="/projects"
            className="text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary"
            onClick={onCloseMobile}
          >
            TaskFlow
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            aria-label="Close menu"
            onClick={onCloseMobile}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Main">
          {nav.map(({ to, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link key={to} to={to} className={linkClass(active)} onClick={onCloseMobile}>
                <Icon className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
