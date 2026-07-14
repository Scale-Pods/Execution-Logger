import type { N8nExecution } from "@/lib/n8n-types";
import {
  executionDuration,
  getRunOrder,
  nodeStatus,
} from "@/lib/n8n-parser";

export interface ExecutionStats {
  executionId: string;
  workflowName: string;
  status: string;
  totalRuntimeMs: number;
  nodesInWorkflow: number;
  nodesExecuted: number;
  edges: number;
  steps: number;
  success: number;
  error: number;
  waiting: number;
  skipped: number;
  totalItems: number;
  missingFields: string[];
}

/**
 * Build a validation + summary report for an execution. Used to render a
 * "what we parsed" bar before / alongside the visual graph and to surface
 * any fields the log did not include.
 */
export function computeExecutionStats(exec: N8nExecution): ExecutionStats {
  const nodes = exec.workflowData?.nodes ?? [];
  const conns = exec.workflowData?.connections ?? {};
  let edges = 0;
  for (const byType of Object.values(conns)) {
    for (const targets of byType.main ?? []) {
      edges += (targets ?? []).length;
    }
  }

  let success = 0;
  let error = 0;
  let waiting = 0;
  let skipped = 0;
  for (const n of nodes) {
    switch (nodeStatus(exec, n.name)) {
      case "success":
        success++;
        break;
      case "error":
        error++;
        break;
      case "waiting":
        waiting++;
        break;
      default:
        skipped++;
    }
  }

  const order = getRunOrder(exec);
  let totalItems = 0;
  for (const { run } of order) {
    for (const branch of run.data?.main ?? []) {
      if (branch) totalItems += branch.length;
    }
  }

  const missingFields: string[] = [];
  if (!exec.startedAt) missingFields.push("startedAt");
  if (!exec.stoppedAt) missingFields.push("stoppedAt");
  if (!exec.workflowData?.name) missingFields.push("workflowName");
  if (!Object.keys(exec.data?.resultData?.runData ?? {}).length)
    missingFields.push("runData");
  if (!nodes.length) missingFields.push("nodes");

  return {
    executionId: String(exec.id ?? "—"),
    workflowName: exec.workflowData?.name ?? "Untitled workflow",
    status: exec.status ?? "unknown",
    totalRuntimeMs: executionDuration(exec),
    nodesInWorkflow: nodes.length,
    nodesExecuted: Object.keys(exec.data?.resultData?.runData ?? {}).length,
    edges,
    steps: order.length,
    success,
    error,
    waiting,
    skipped,
    totalItems,
    missingFields,
  };
}
