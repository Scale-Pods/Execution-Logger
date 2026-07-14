import { CheckCircle2, AlertCircle, Loader2, MinusCircle } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import { getNodeVisual } from "@/lib/node-icons";
import {
  getNodeRun,
  nodeStatus,
  formatDuration,
} from "@/lib/n8n-parser";
import { cn } from "@/lib/utils";

export const NODE_SIZE = 100;

export function WorkflowNode({
  node,
  exec,
  onClick,
  onOpen,
  selected,
}: {
  node: N8nNode;
  exec: N8nExecution;
  onClick: () => void;
  onOpen?: () => void;
  selected?: boolean;
}) {
  const { Icon, color } = getNodeVisual(node.type);
  const status = nodeStatus(exec, node.name);
  const run = getNodeRun(exec, node.name);
  const dimmed = status === "skipped";
  const isTrigger =
    node.type.includes("trigger") ||
    node.type.includes("webhook") ||
    node.type.includes("Trigger");

  return (
    <button
      onClick={onClick}
      onDoubleClick={onOpen}
      className="group absolute flex flex-col items-center"
      style={{ width: NODE_SIZE, opacity: dimmed ? 0.4 : 1 }}
    >
      {/* Node tile */}
      <div
        className={cn(
          "relative flex items-center justify-center border bg-node-tile transition-all",
          isTrigger ? "rounded-l-[28px] rounded-r-lg" : "rounded-lg",
          selected
            ? "border-primary shadow-[0_0_0_2px_var(--primary)]"
            : status === "error"
              ? "border-error shadow-[0_0_0_1px_var(--error)]"
              : status === "waiting"
                ? "border-warning"
                : status === "success"
                  ? "border-success/50"
                  : "border-border",
          !selected && "group-hover:border-node-accent group-hover:shadow-[0_0_0_2px_var(--node-accent)]",
        )}
        style={{ width: NODE_SIZE, height: NODE_SIZE }}
      >
        {/* Colored icon box — matches n8n's branded icon squares */}
        <div
          className="flex h-12 w-12 items-center justify-center rounded-lg"
          style={{ backgroundColor: color }}
        >
          <Icon className="h-7 w-7 text-white drop-shadow-sm" />
        </div>

        {/* Status badge bottom center */}
        {status === "skipped" ? (
          <div className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm">
            <MinusCircle className="h-3 w-3" /> skipped
          </div>
        ) : (
          <div className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium shadow-sm">
            {status === "success" ? (
              <CheckCircle2 className="h-3 w-3 text-success" />
            ) : status === "waiting" ? (
              <Loader2 className="h-3 w-3 animate-spin text-warning" />
            ) : (
              <AlertCircle className="h-3 w-3 text-error" />
            )}
            {run && (
              <span className="text-muted-foreground">
                {formatDuration(run.executionTime)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Node label */}
      <div className="mt-5 max-w-[130px] text-center text-[12px] font-medium leading-tight text-foreground">
        {node.name}
      </div>
    </button>
  );
}
