import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  List,
  GitBranch,
  AlertTriangle,
  BarChart3,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/archive", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/archive/executions", label: "Executions", icon: List, exact: false },
  { to: "/archive/workflows", label: "Workflows", icon: GitBranch, exact: false },
  { to: "/archive/recent-errors", label: "Failed", icon: AlertTriangle, exact: false },
  { to: "/analytics", label: "Analytics", icon: BarChart3, exact: false },
];

export function ArchiveShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const isActive = (to: string, exact: boolean) => {
    if (exact) return pathname === "/archive" || pathname === "/archive/";
    return pathname === to || pathname.startsWith(to + "/") || pathname.startsWith(to);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Left sidebar — matches n8n's nav panel */}
      <aside className="flex w-[200px] shrink-0 flex-col border-r border-border bg-sidebar">
        {/* Logo / brand area */}
        <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span className="text-sm font-semibold text-foreground">ScalePods</span>
        </div>

        {/* Nav items */}
        <nav className="flex flex-1 flex-col gap-0.5 p-2 pt-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => {
            const active = isActive(to, exact);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Back to visualizer at bottom */}
        <div className="border-t border-border p-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            Visualizer
          </Link>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
