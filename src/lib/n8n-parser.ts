import type {
  N8nExecution,
  N8nItem,
  N8nNode,
  N8nNodeRun,
  N8nWorkflowData,
} from "./n8n-types";
import { parse as flattedParse } from "flatted";

export function parseExecutions(raw: string): N8nExecution[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("That isn't valid JSON. Check for trailing commas or truncation.");
  }
  const arr = Array.isArray(data) ? data : [data];
  if (!arr.length) throw new Error("No executions found in the JSON.");
  const out: N8nExecution[] = [];
  for (const exec of arr) {
    if (!exec || typeof exec !== "object" || !(exec as Record<string, unknown>).workflowData) {
      throw new Error(
        "This doesn't look like an n8n execution log (missing workflowData).",
      );
    }
    out.push(normalizeExecution(rehydrateExecution(exec as Record<string, unknown>)));
  }
  return out;
}

/**
 * n8n stores execution logs in two shapes:
 *  1. Expanded: { id, data: { resultData: { runData } }, startedAt, ... }
 *  2. Flatted (from the `flatted` npm lib): a top-level `executionData` ARRAY
 *     where object values are string indices pointing into the same array.
 *     Also uses `executionId` instead of `id`.
 * This rebuilds shape (2) into shape (1) so the rest of the app is unchanged.
 */
export function rehydrateExecution(exec: Record<string, unknown>): N8nExecution {
  // Already expanded — nothing to do.
  if (exec.data && (exec.data as Record<string, unknown>).resultData) {
    return exec as unknown as N8nExecution;
  }

  const flat = exec.executionData ?? exec.data;
  if (Array.isArray(flat)) {
    let root: Record<string, unknown> = {};
    try {
      root = flattedParse(JSON.stringify(flat)) as Record<string, unknown>;
    } catch {
      root = {};
    }
    const resultData = (root.resultData ?? {}) as Record<string, unknown>;
    const runData = (resultData.runData ?? {}) as Record<string, N8nNodeRun[]>;

    // Derive top-level timestamps/status from runData when absent.
    const times = deriveExecutionTimes(runData);
    const anyError = Object.values(runData).some((runs) =>
      runs?.some?.((r) => r.executionStatus === "error"),
    );

    return {
      ...(exec as object),
      id: String(exec.id ?? exec.executionId ?? ""),
      status:
        (exec.status as string) ??
        (anyError ? "error" : exec.finished === false ? "running" : "success"),
      startedAt: (exec.startedAt as string) ?? times.startedAt,
      stoppedAt: (exec.stoppedAt as string) ?? times.stoppedAt,
      createdAt: (exec.createdAt as string) ?? times.startedAt,
      data: {
        ...(root as object),
        resultData: {
          ...resultData,
          runData,
          lastNodeExecuted: resultData.lastNodeExecuted,
          error: resultData.error,
        },
      },
    } as unknown as N8nExecution;
  }

  // Unknown/expanded-ish — pass through with id fallback.
  return {
    ...(exec as object),
    id: String(exec.id ?? exec.executionId ?? ""),
  } as unknown as N8nExecution;
}

function deriveExecutionTimes(runData: Record<string, N8nNodeRun[]>): {
  startedAt: string;
  stoppedAt: string;
} {
  let min = Infinity;
  let max = -Infinity;
  for (const runs of Object.values(runData)) {
    for (const r of runs ?? []) {
      const start = Number(r.startTime) || 0;
      if (!start) continue;
      min = Math.min(min, start);
      max = Math.max(max, start + (Number(r.executionTime) || 0));
    }
  }
  if (!isFinite(min)) return { startedAt: "", stoppedAt: "" };
  return {
    startedAt: new Date(min).toISOString(),
    stoppedAt: new Date(max).toISOString(),
  };
}

/**
 * Defensively normalize an execution so the UI never crashes on malformed or
 * partial logs. Unknown fields are preserved; only missing required shapes are
 * filled with safe defaults.
 */
export function normalizeExecution(exec: N8nExecution): N8nExecution {
  const wd = (exec.workflowData ?? {}) as N8nWorkflowData;
  const nodes: N8nNode[] = Array.isArray(wd.nodes) ? wd.nodes : [];
  const safeNodes = nodes.map((n, i) => ({
    ...n,
    id: n?.id ?? n?.name ?? `node-${i}`,
    name: n?.name ?? n?.id ?? `Node ${i + 1}`,
    type: n?.type ?? "",
    position:
      Array.isArray(n?.position) && n.position.length >= 2
        ? ([Number(n.position[0]) || 0, Number(n.position[1]) || 0] as [number, number])
        : ([(i % 5) * 220, Math.floor(i / 5) * 160] as [number, number]),
  }));
  return {
    ...exec,
    status: exec.status ?? (exec.finished ? "success" : "unknown"),
    workflowData: {
      ...wd,
      name: wd.name ?? "Untitled workflow",
      nodes: safeNodes,
      connections: wd.connections ?? {},
    },
    data: {
      ...exec.data,
      resultData: {
        ...exec.data?.resultData,
        runData: exec.data?.resultData?.runData ?? {},
      },
    },
  };
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(3)}s`;
}

export function executionDuration(exec: N8nExecution): number {
  const start = new Date(exec.startedAt).getTime();
  const stop = new Date(exec.stoppedAt).getTime();
  if (isNaN(start) || isNaN(stop)) return 0;
  return Math.max(0, stop - start);
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  // Use UTC consistently so SSR and client render the same string
  // (avoids React hydration mismatches from timezone differences).
  const month = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  const day = d.getUTCDate();
  const time = d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
  });
  return `${month} ${day}, ${time}`;
}

/** Full timestamp incl. milliseconds, UTC. */
export function formatFullTimestamp(input: string | number): string {
  const d = new Date(input);
  if (isNaN(d.getTime())) return String(input);
  return (
    d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }) + ` .${String(d.getUTCMilliseconds()).padStart(3, "0")}`
  );
}

export function statusLabel(exec: N8nExecution): string {
  switch (exec.status) {
    case "success":
      return "Succeeded";
    case "error":
    case "crashed":
      return "Error";
    case "running":
      return "Running";
    case "waiting":
      return "Waiting";
    case "canceled":
      return "Canceled";
    default:
      return exec.status;
  }
}

export function getNodeRuns(
  exec: N8nExecution,
  nodeName: string,
): N8nNodeRun[] | undefined {
  return exec.data?.resultData?.runData?.[nodeName];
}

export function getNodeRun(
  exec: N8nExecution,
  nodeName: string,
  runIndex = 0,
): N8nNodeRun | undefined {
  return getNodeRuns(exec, nodeName)?.[runIndex];
}

/** Output items for a node at a given output index across the last run. */
export function getNodeOutputItems(
  exec: N8nExecution,
  nodeName: string,
  outputIndex = 0,
): N8nItem[] {
  const runs = getNodeRuns(exec, nodeName);
  if (!runs?.length) return [];
  const out: N8nItem[] = [];
  for (const run of runs) {
    const branch = run.data?.main?.[outputIndex];
    if (branch) out.push(...branch);
  }
  return out;
}

export function countNodeOutputItems(
  exec: N8nExecution,
  nodeName: string,
  outputIndex = 0,
): number {
  return getNodeOutputItems(exec, nodeName, outputIndex).length;
}

/** Input items for a node = output of its source nodes. */
export function getNodeInputItems(
  exec: N8nExecution,
  nodeName: string,
): N8nItem[] {
  const run = getNodeRun(exec, nodeName);
  if (!run?.source?.length) return [];
  const out: N8nItem[] = [];
  for (const src of run.source) {
    if (!src?.previousNode) continue;
    out.push(
      ...getNodeOutputItems(exec, src.previousNode, src.previousNodeOutput ?? 0),
    );
  }
  return out;
}

export interface RunOrderEntry {
  node: string;
  run: N8nNodeRun;
  runIndex: number;
}

export function getRunOrder(exec: N8nExecution): RunOrderEntry[] {
  const runData = exec.data?.resultData?.runData ?? {};
  const entries: RunOrderEntry[] = [];
  for (const [node, runs] of Object.entries(runData)) {
    runs.forEach((run, runIndex) => entries.push({ node, run, runIndex }));
  }
  entries.sort((a, b) => {
    const ai = a.run.executionIndex ?? a.run.startTime;
    const bi = b.run.executionIndex ?? b.run.startTime;
    return ai - bi;
  });
  return entries;
}

export function nodeExecuted(exec: N8nExecution, nodeName: string): boolean {
  return !!getNodeRuns(exec, nodeName)?.length;
}

export function nodeStatus(
  exec: N8nExecution,
  nodeName: string,
): "success" | "error" | "waiting" | "skipped" {
  const runs = getNodeRuns(exec, nodeName);
  if (!runs?.length) return "skipped";
  if (runs.some((r) => r.executionStatus === "error")) return "error";
  if (runs.some((r) => r.executionStatus === "waiting")) return "waiting";
  return "success";
}

/** Total output items across all output branches for a node. */
export function totalNodeItems(exec: N8nExecution, nodeName: string): number {
  const runs = getNodeRuns(exec, nodeName);
  if (!runs?.length) return 0;
  let total = 0;
  for (const run of runs) {
    for (const branch of run.data?.main ?? []) {
      if (branch) total += branch.length;
    }
  }
  return total;
}

export function nodeOutputBranchCount(node: N8nNode, exec: N8nExecution): number {
  const conns = exec.workflowData.connections?.[node.name]?.main;
  if (conns) return Math.max(1, conns.length);
  const run = getNodeRun(exec, node.name);
  return Math.max(1, run?.data?.main?.length ?? 1);
}

/** Bounding box of all node positions. */
export function nodesBounds(nodes: N8nNode[]) {
  if (!nodes.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const n of nodes) {
    const [x, y] = n.position;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

/** Names of nodes that actually executed in this run. */
export function executedNodeNames(exec: N8nExecution): Set<string> {
  return new Set(Object.keys(exec.data?.resultData?.runData ?? {}));
}

/** First error found across a node's runs, if any. */
export function getNodeError(
  exec: N8nExecution,
  nodeName: string,
): { message?: string; description?: string } | null {
  const runs = getNodeRuns(exec, nodeName);
  if (!runs?.length) return null;
  for (const r of runs) {
    if (r.error) return r.error;
  }
  return null;
}