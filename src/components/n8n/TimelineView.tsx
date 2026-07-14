import { useMemo } from "react";
import { CheckCircle2, AlertCircle, Clock } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import { getRunOrder, formatDuration } from "@/lib/n8n-parser";
import { getNodeVisual } from "@/lib/node-icons";
import { cn } from "@/lib/utils";

/** Horizontal-proportional timeline of node execution order & durations. */
export function TimelineView({
  exec,
  selectedNodeName,
  onNodeClick,
  onNodeOpen,
}: {
  exec: N8nExecution;
  selectedNodeName?: string | null;
  onNodeClick: (n: N8nNode) => void;
  onNodeOpen: (n: N8nNode) => void;
}) {
  const order = useMemo(() => getRunOrder(exec), [exec]);
  const nodeByName = useMemo(
    () => new Map(exec.workflowData.nodes.map((n) => [n.name, n])),
    [exec],
  );
  const maxTime = Math.max(1, ...order.map((e) => e.run.executionTime || 0));
  const t0 = order.length ? order[0].run.startTime : 0;

  if (!order.length)
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        No executed steps to plot.
      </div>
    );

  return (
    <div className="h-full overflow-auto n8n-scroll p-4">
      <div className="space-y-1">
        {order.map((entry, i) => {
          const node = nodeByName.get(entry.node);
          const { Icon, color } = node ? getNodeVisual(node.type) : getNodeVisual("");
          const ok = entry.run.executionStatus === "success";
          const pct = ((entry.run.executionTime || 0) / maxTime) * 100;
          const offset = t0 ? ((entry.run.startTime - t0) / (maxTime * order.length || 1)) * 0 : 0;
          const isSel = selectedNodeName === entry.node;
          return (
            <button
              key={`${entry.node}-${entry.runIndex}-${i}`}
              onClick={() => node && onNodeClick(node)}
              onDoubleClick={() => node && onNodeOpen(node)}
              className={cn(
                "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-accent/40",
                isSel && "bg-accent/50",
              )}
            >
              <span className="w-6 text-right text-[10px] tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <Icon className="h-4 w-4 shrink-0" style={{ color }} />
              <span className="w-48 shrink-0 truncate text-sm text-foreground">
                {entry.node}
              </span>
              <div className="relative h-3 flex-1 rounded bg-muted/40">
                <div
                  className={cn(
                    "absolute top-0 h-3 rounded",
                    ok ? "bg-success/70" : "bg-error/70",
                  )}
                  style={{ left: `${offset}%`, width: `${Math.max(2, pct)}%` }}
                />
              </div>
              <span className="flex w-16 shrink-0 items-center justify-end gap-1 text-xs tabular-nums text-muted-foreground">
                <Clock className="h-3 w-3" />
                {formatDuration(entry.run.executionTime || 0)}
              </span>
              {ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-error" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
