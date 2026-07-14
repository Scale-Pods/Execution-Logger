import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import type { N8nExecution } from "@/lib/n8n-types";
import { computeExecutionStats } from "@/lib/n8n/execution-stats";
import { formatDuration } from "@/lib/n8n-parser";

function Card({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="min-w-[92px] rounded-lg border border-border bg-card/70 px-3 py-1.5 backdrop-blur">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`text-sm font-semibold ${tone ?? "text-foreground"}`}>{value}</div>
    </div>
  );
}

export function SummaryBar({ exec }: { exec: N8nExecution }) {
  const s = useMemo(() => computeExecutionStats(exec), [exec]);
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-background/60 px-4 py-2">
      <Card label="Nodes" value={`${s.nodesExecuted}/${s.nodesInWorkflow}`} />
      <Card label="Edges" value={s.edges} />
      <Card label="Steps" value={s.steps} />
      <Card label="Items" value={s.totalItems} />
      <Card label="Runtime" value={formatDuration(s.totalRuntimeMs)} />
      <Card label="Success" value={s.success} tone="text-success" />
      {s.error > 0 && <Card label="Errors" value={s.error} tone="text-error" />}
      {s.waiting > 0 && <Card label="Waiting" value={s.waiting} tone="text-amber-400" />}
      {s.skipped > 0 && <Card label="Skipped" value={s.skipped} tone="text-muted-foreground" />}
      {s.missingFields.length > 0 && (
        <div className="ml-auto flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Missing: {s.missingFields.join(", ")}
        </div>
      )}
    </div>
  );
}
