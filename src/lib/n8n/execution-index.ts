import type { N8nExecution, N8nNode, N8nNodeRun } from "@/lib/n8n-types";
import { resolveNodeType, type NodeDefinition } from "./node-registry";

export interface RunRef {
  node: string;
  runIndex: number;
  run: N8nNodeRun;
}

/**
 * Precomputed indexes over a single execution so the UI can look up runs,
 * relationships and metadata in O(1) instead of repeatedly scanning runData.
 * Build once per execution (memoize on exec.id) and pass down to components.
 */
export class ExecutionIndex {
  readonly exec: N8nExecution;
  /** node name -> node definition from workflowData */
  readonly nodeByName = new Map<string, N8nNode>();
  /** node name -> resolved registry metadata */
  readonly metaByName = new Map<string, NodeDefinition>();
  /** node name -> all runs */
  readonly runsByName = new Map<string, N8nNodeRun[]>();
  /** global executionIndex -> run reference */
  readonly byExecutionIndex = new Map<number, RunRef>();
  /** ordered list of runs by execution order */
  readonly order: RunRef[] = [];
  /** node name -> downstream node names (from connections) */
  readonly downstream = new Map<string, Set<string>>();
  /** node name -> upstream node names (from connections) */
  readonly upstream = new Map<string, Set<string>>();

  constructor(exec: N8nExecution) {
    this.exec = exec;
    for (const n of exec.workflowData?.nodes ?? []) {
      this.nodeByName.set(n.name, n);
      this.metaByName.set(n.name, resolveNodeType(n.type));
    }

    const runData = exec.data?.resultData?.runData ?? {};
    for (const [name, runs] of Object.entries(runData)) {
      this.runsByName.set(name, runs);
      runs.forEach((run, runIndex) => {
        const ref: RunRef = { node: name, runIndex, run };
        this.order.push(ref);
        if (typeof run.executionIndex === "number") {
          this.byExecutionIndex.set(run.executionIndex, ref);
        }
      });
    }
    this.order.sort((a, b) => {
      const ai = a.run.executionIndex ?? a.run.startTime ?? 0;
      const bi = b.run.executionIndex ?? b.run.startTime ?? 0;
      return ai - bi;
    });

    const conns = exec.workflowData?.connections ?? {};
    for (const [from, byType] of Object.entries(conns)) {
      for (const targets of byType.main ?? []) {
        for (const tg of targets ?? []) {
          if (!tg?.node) continue;
          (this.downstream.get(from) ?? this.downstream.set(from, new Set()).get(from)!).add(tg.node);
          (this.upstream.get(tg.node) ?? this.upstream.set(tg.node, new Set()).get(tg.node)!).add(from);
        }
      }
    }
  }

  meta(name: string): NodeDefinition | undefined {
    return this.metaByName.get(name);
  }

  /** Transitive set of nodes reachable downstream (or upstream) from a node. */
  private traverse(start: string, edges: Map<string, Set<string>>): Set<string> {
    const seen = new Set<string>();
    const stack = [...(edges.get(start) ?? [])];
    while (stack.length) {
      const cur = stack.pop()!;
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const next of edges.get(cur) ?? []) stack.push(next);
    }
    return seen;
  }

  downstreamPath(name: string): Set<string> {
    return this.traverse(name, this.downstream);
  }
  upstreamPath(name: string): Set<string> {
    return this.traverse(name, this.upstream);
  }
}

const indexCache = new WeakMap<N8nExecution, ExecutionIndex>();

/** Memoized accessor keyed by the execution object identity. */
export function getExecutionIndex(exec: N8nExecution): ExecutionIndex {
  let idx = indexCache.get(exec);
  if (!idx) {
    idx = new ExecutionIndex(exec);
    indexCache.set(exec, idx);
  }
  return idx;
}