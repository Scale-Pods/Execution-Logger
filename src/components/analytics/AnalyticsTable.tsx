// Interactive workflow table for the Analytics Dashboard.
//
// - client-side search (by name) + sortable columns + pagination
// - clicking a row opens a Sheet drawer (NOT a route navigation) that lazily
//   fetches a workflow-scoped `inspect` payload for per-workflow detail:
//   runtime percentiles, failure history and execution counts.

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fmtNumber, fmtPercent, fmtTime } from "@/lib/archive-api";
import type { WorkflowStat } from "@/lib/analytics";
import { useAnalyticsInspect } from "@/hooks/useAnalytics";
import { ColumnSeries } from "./charts";

type SortKey = "name" | "executions" | "failures" | "failureRate";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "name", label: "Workflow", numeric: false },
  { key: "executions", label: "Executions", numeric: true },
  { key: "failures", label: "Failures", numeric: true },
  { key: "failureRate", label: "Failure rate", numeric: true },
];

const PAGE_SIZE = 8;

function sortRows(rows: WorkflowStat[], key: SortKey, dir: SortDir): WorkflowStat[] {
  const factor = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "name") return factor * a.name.localeCompare(b.name);
    const av = (a[key] as number | undefined) ?? 0;
    const bv = (b[key] as number | undefined) ?? 0;
    return factor * (av - bv);
  });
}

export function AnalyticsTable({
  rows,
  days,
  title = "Workflows",
}: {
  rows: WorkflowStat[];
  /** Current look-back window, passed through to the scoped drawer query. */
  days: number;
  title?: string;
}) {
  const [search, setSearch] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("executions");
  const [sortDir, setSortDir] = React.useState<SortDir>("desc");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<WorkflowStat | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
    return sortRows(base, sortKey, sortDir);
  }, [rows, search, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  React.useEffect(() => {
    setPage(1);
  }, [search, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  return (
    <div className="rounded-lg border border-border bg-card">
      {/* header / search */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <h3 className="mr-auto text-sm font-semibold text-foreground">{title}</h3>
        <div className="relative min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows…"
            className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-2 text-xs text-foreground outline-none focus:border-ring"
          />
        </div>
      </div>

      {/* table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              {COLUMNS.map((c) => {
                const activeSort = c.key === sortKey;
                const Icon = !activeSort ? ChevronsUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={c.key}
                    className={cn(
                      "px-3 py-2 text-xs font-medium text-muted-foreground",
                      c.numeric ? "text-right" : "text-left",
                    )}
                  >
                    <button
                      onClick={() => toggleSort(c.key)}
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-foreground",
                        c.numeric && "flex-row-reverse",
                        activeSort && "text-foreground",
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {c.label}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-3 py-8 text-center text-xs text-muted-foreground">
                  No workflows match your search.
                </td>
              </tr>
            ) : (
              pageRows.map((r) => (
                <tr
                  key={r.id || r.name}
                  onClick={() => setSelected(r)}
                  className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-accent/50"
                >
                  <td className="max-w-[240px] truncate px-3 py-2.5 font-medium text-foreground">
                    {r.name}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {fmtNumber(r.executions)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {fmtNumber(r.failures)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    <span className={cn(r.failureRate >= 5 ? "text-error" : "text-muted-foreground")}>
                      {fmtPercent(r.failureRate)}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* pagination */}
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs text-muted-foreground">
          {filtered.length} workflow{filtered.length === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-1">
          <span className="px-1 text-xs text-muted-foreground">
            Page {safePage} / {pageCount}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="flex h-7 items-center gap-0.5 rounded-md border border-border px-2 text-xs hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            disabled={safePage >= pageCount}
            className="flex h-7 items-center gap-0.5 rounded-md border border-border px-2 text-xs hover:bg-accent disabled:opacity-40"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <WorkflowDrawer
        workflow={selected}
        days={days}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Drawer — lazy workflow-scoped detail
 * ------------------------------------------------------------------ */

function WorkflowDrawer({
  workflow,
  days,
  onClose,
}: {
  workflow: WorkflowStat | null;
  days: number;
  onClose: () => void;
}) {
  const open = workflow !== null;
  const inspectQ = useAnalyticsInspect(
    { days },
    { enabled: open && !!workflow?.id },
  );

  // Prefer the scoped payload's workflow detail, falling back to the row we
  // already have so the drawer never renders empty.
  const detail = inspectQ.data?.workflow ?? workflow ?? undefined;
  const failureHistory = inspectQ.data?.failureHistory ?? [];

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="pr-6 text-base">{workflow?.name ?? "Workflow"}</SheetTitle>
          <SheetDescription>
            Performance over the last {days} days.
          </SheetDescription>
        </SheetHeader>

        {/* headline counts (always available from the row) */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <DrawerStat label="Executions" value={fmtNumber(detail?.executions ?? 0)} />
          <DrawerStat label="Failures" value={fmtNumber(detail?.failures ?? 0)} />
          <DrawerStat
            label="Failure rate"
            value={fmtPercent(detail?.failureRate ?? 0)}
            accent={(detail?.failureRate ?? 0) >= 5 ? "error" : "default"}
          />
          <DrawerStat
            label="Last run"
            value={detail?.lastExecution ? fmtTime(detail.lastExecution) : "\u2014"}
          />
        </div>
        {/* failure history mini chart */}
        <div className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Failure history
          </h4>
          {inspectQ.isLoading ? (
            <Skeleton className="h-[160px] w-full" />
          ) : failureHistory.length === 0 ? (
            <div className="flex h-[120px] items-center justify-center text-xs text-muted-foreground">
              No failures recorded in this period.
            </div>
          ) : (
            <ColumnSeries data={failureHistory} height={160} color="var(--error)" label="Failures" />
          )}
        </div>

        <button
          onClick={onClose}
          className="mt-6 inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" /> Close
        </button>
      </SheetContent>
    </Sheet>
  );
}


function DrawerStat({
  label,
  value,
  accent = "default",
  compact = false,
}: {
  label: string;
  value: React.ReactNode;
  accent?: "default" | "error";
  compact?: boolean;
}) {
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div
        className={cn(
          "font-semibold tabular-nums",
          compact ? "text-sm" : "text-base",
          accent === "error" ? "text-error" : "text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}
