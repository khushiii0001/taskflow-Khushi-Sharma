import { Link, useNavigate } from "react-router-dom";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/store/auth";

type NavbarProps = {
  onMenuClick?: () => void;
};

export function Navbar({ onMenuClick }: NavbarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0 shadow-sm md:hidden"
            aria-label="Open menu"
            onClick={onMenuClick}
          >
            <Menu className="h-4 w-4" />
          </Button>
          <Link
            to="/projects"
            className="truncate text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary md:hidden"
          >
            TaskFlow
          </Link>
          <span className="hidden text-sm font-medium text-muted-foreground md:inline">
            Workspace
          </span>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-4">
          {user ? (
            <div className="hidden min-w-0 flex-col items-end sm:flex">
              <span className="max-w-[10rem] truncate text-sm font-semibold text-foreground sm:max-w-xs" title={user.name}>
                {user.name}
              </span>
              <span className="max-w-[10rem] truncate text-xs text-muted-foreground sm:max-w-xs" title={user.email}>
                {user.email}
              </span>
            </div>
          ) : null}
          {user ? (
            <span className="max-w-[6rem] truncate text-xs font-semibold text-foreground sm:hidden" title={user.email}>
              {user.name}
            </span>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 shadow-sm transition-colors hover:bg-accent"
            aria-label="Log out"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden />
            <span className="ml-1.5 hidden sm:inline">Log out</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
