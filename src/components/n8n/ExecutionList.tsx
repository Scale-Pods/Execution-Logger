import { useMemo, useState } from "react";
import { RotateCw, User, Search, Download } from "lucide-react";
import type { N8nExecution } from "@/lib/n8n-types";
import {
  executionDuration,
  formatDuration,
  formatTimestamp,
  statusLabel,
} from "@/lib/n8n-parser";
import { cn } from "@/lib/utils";

type SortKey = "newest" | "oldest" | "duration";
type StatusFilter = "all" | "success" | "error";

export function ExecutionList({
  executions,
  selectedIndex,
  onSelect,
}: {
  executions: N8nExecution[];
  selectedIndex: number;
  onSelect: (i: number) => void;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [status, setStatus] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const isErr = (e: N8nExecution) =>
      e.status === "error" || e.status === "crashed";
    const rows = executions
      .map((exec, i) => ({ exec, i }))
      .filter(({ exec }) => {
        if (status === "error" && !isErr(exec)) return false;
        if (status === "success" && isErr(exec)) return false;
        if (!term) return true;
        return (
          exec.workflowData.name?.toLowerCase().includes(term) ||
          String(exec.id).toLowerCase().includes(term) ||
          exec.status?.toLowerCase().includes(term) ||
          formatTimestamp(exec.startedAt).toLowerCase().includes(term)
        );
      });
    rows.sort((a, b) => {
      if (sort === "duration")
        return executionDuration(b.exec) - executionDuration(a.exec);
      const at = new Date(a.exec.startedAt).getTime() || 0;
      const bt = new Date(b.exec.startedAt).getTime() || 0;
      return sort === "oldest" ? at - bt : bt - at;
    });
    return rows;
  }, [executions, q, sort, status]);

  const exportSummary = () => {
    const rows = executions.map((e) => ({
      id: e.id,
      workflow: e.workflowData?.name,
      status: e.status,
      startedAt: e.startedAt,
      durationMs: executionDuration(e),
    }));
    const blob = new Blob([JSON.stringify(rows, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "executions-summary.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="space-y-2.5 px-3 py-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Executions{" "}
            <span className="text-xs font-normal text-muted-foreground">
              ({filtered.length}/{executions.length})
            </span>
          </h2>
          <button
            onClick={exportSummary}
            title="Export summary"
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, id, status…"
            className="w-full rounded-md border border-input bg-card py-1.5 pl-8 pr-2 text-xs text-foreground outline-none focus:border-ring"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="flex-1 rounded-md border border-input bg-card px-2 py-1 text-xs text-foreground outline-none focus:border-ring"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="duration">Duration</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="flex-1 rounded-md border border-input bg-card px-2 py-1 text-xs text-foreground outline-none focus:border-ring"
          >
            <option value="all">All status</option>
            <option value="success">Success</option>
            <option value="error">Error</option>
          </select>
        </div>
      </div>
      <div className="flex-1 overflow-auto n8n-scroll">
        {filtered.length === 0 && (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            No executions match “{q}”.
          </p>
        )}
        {filtered.map(({ exec, i }) => {
          const isError = exec.status === "error" || exec.status === "crashed";
          const dur = executionDuration(exec);
          return (
            <button
              key={exec.id + i}
              onClick={() => onSelect(i)}
              className={cn(
                "relative flex w-full items-start gap-2 border-l-2 px-4 py-2.5 text-left transition-colors",
                i === selectedIndex
                  ? "border-primary bg-accent/60"
                  : "border-transparent hover:bg-accent/30",
              )}
            >
              <span
                className={cn(
                  "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                  isError ? "bg-error" : "bg-success",
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {exec.workflowData.name ?? "Workflow"}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {formatTimestamp(exec.startedAt)} · ID#{exec.id}
                </div>
                <div
                  className={cn(
                    "text-xs",
                    isError ? "text-error" : "text-success",
                  )}
                >
                  {statusLabel(exec)} in {formatDuration(dur)}
                </div>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-muted-foreground">
                {exec.retryOf && <RotateCw className="h-3.5 w-3.5" />}
                {exec.mode === "manual" ? (
                  <User className="h-3.5 w-3.5" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}