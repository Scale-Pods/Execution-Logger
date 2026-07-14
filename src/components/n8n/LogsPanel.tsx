import { CheckCircle2, AlertCircle } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import { getRunOrder, formatDuration, executionDuration, statusLabel } from "@/lib/n8n-parser";
import { getNodeVisual } from "@/lib/node-icons";
import { cn } from "@/lib/utils";

export function LogsPanel({
  exec,
  onNodeClick,
  onNodeOpen,
  selectedNodeName,
}: {
  exec: N8nExecution;
  onNodeClick: (node: N8nNode) => void;
  onNodeOpen: (node: N8nNode) => void;
  selectedNodeName?: string | null;
}) {
  const order = getRunOrder(exec);
  const nodeByName = new Map(exec.workflowData.nodes.map((n) => [n.name, n]));
  const isError = exec.status === "error" || exec.status === "crashed";

  return (
    <div className="flex h-full flex-col border-t border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-sm font-semibold text-foreground">
          Logs <span className="text-muted-foreground">· {order.length} steps</span>
        </span>
        <span className={cn("text-xs", isError ? "text-error" : "text-success")}>
          {statusLabel(exec)} in {formatDuration(executionDuration(exec))}
        </span>
      </div>
      <div className="flex-1 overflow-auto n8n-scroll">
        {order.map((entry, i) => {
          const node = nodeByName.get(entry.node);
          const { Icon, color } = node
            ? getNodeVisual(node.type)
            : getNodeVisual("");
          const ok = entry.run.executionStatus === "success";
          const isSel = selectedNodeName === entry.node;
          return (
            <button
              key={`${entry.node}-${entry.runIndex}-${i}`}
              onClick={() => node && onNodeClick(node)}
              onDoubleClick={() => node && onNodeOpen(node)}
              className={cn(
                "flex w-full items-center gap-2.5 border-l-2 px-4 py-1.5 text-left hover:bg-accent/40",
                isSel ? "border-primary bg-accent/40" : "border-transparent",
              )}
            >
              <span className="w-4 text-right text-[10px] tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <Icon className="h-4 w-4 shrink-0" style={{ color }} />
              <span className="flex-1 truncate text-sm text-foreground">
                {entry.node}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDuration(entry.run.executionTime)}
              </span>
              {ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-error" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}