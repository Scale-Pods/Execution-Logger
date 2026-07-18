// Shared helpers for the Execution Archive module.
// Talks to the n8n webhook-backed dashboard API.

import type { N8nConnectionTarget, N8nExecution, N8nNode, N8nWorkflowData } from "./n8n-types";
import { normalizeExecution, rehydrateExecution } from "./n8n-parser";
import { archiveProxy } from "./archive-proxy.functions";

// All requests are proxied through the `archiveProxy` server function so the
// n8n webhook URLs never ship in the client bundle and every call requires
// an unlocked site session (see src/lib/gate.functions.ts).
type Scope = "list" | "detail" | "dash" | "analytics";

async function requestJson<T>(
  scope: Scope,
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  const { body } = await archiveProxy({ data: { scope, path, params } });
  if (!body || !body.trim()) return null as unknown as T;
  try {
    return JSON.parse(body) as T;
  } catch {
    return null as unknown as T;
  }
}

// Default client used by the list + dashboard pages. Hits LIST_BASE only.
export async function apiGet<T = unknown>(
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  return requestJson<T>("list", path, params);
}

// Execution LIST endpoint. Supports pagination/search/filter/sort.
// MUST NOT be used to fetch a single execution.
export async function getExecutionList<T = unknown>(
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  return requestJson<T>("list", "/api/executions", params);
}

// Execution DETAIL endpoint. Completely separate webhook.
// MUST always fetch fresh by executionId — never reuse the list endpoint.
export async function getExecutionDetail<T = unknown>(executionId: string): Promise<T> {
  return requestJson<T>(
    "detail",
    `/api/executions/${encodeURIComponent(executionId)}`,
  );
}

/* ---------------- dashboard API ---------------- */

export async function dashGet<T = unknown>(
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  return requestJson<T>("dash", path, params);
}

// Analytics API. Separate webhook from the archive dashboard
// (ANALYTICS_BASE -> .../webhook/wf-api-n8n-analytics).
export async function analyticsGet<T = unknown>(
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  return requestJson<T>("analytics", path, params);
}

// GET /api/dashboard/stats
export async function getDashboardStats(): Promise<DashboardStats> {
  const data = await dashGet("/api/dashboard/stats");
  const body = extractObject(data);
  const s = (isRecord(body.stats) ? body.stats : body) as Record<string, unknown>;
  const total = extractNumber(pick(s, "totalExecutions", "total_executions", "total")) ?? 0;
  const archived = extractNumber(pick(s, "archivedExecutions", "archived_executions", "archived")) ?? 0;
  const pending = extractNumber(pick(s, "pendingExecutions", "pending_executions", "pending")) ?? 0;
  const success = extractNumber(pick(s, "successfulExecutions", "successful_executions", "success")) ?? 0;
  const failures = extractNumber(pick(s, "failedExecutions", "failed_executions", "failures")) ?? 0;
  const averageDuration =
    extractNumber(pick(s, "averageDurationMs", "average_duration_ms", "averageDuration")) ?? 0;
  return {
    total,
    archived,
    pending,
    success,
    failures,
    failureRate: total ? (failures / total) * 100 : 0,
    successRate: total ? (success / total) * 100 : 0,
    averageDuration,
    largePending: extractNumber(pick(s, "largePendingExecutions", "large_pending_executions")),
    totalStorageBytes: extractNumber(pick(s, "totalStorageBytes", "total_storage_bytes")),
    archivedToday: extractNumber(pick(s, "archivedToday", "archived_today")),
  };
}

export interface Paged<T> {
  rows: T[];
  pagination: ReturnType<typeof extractPagination>;
}

// GET /api/dashboard/workflows
export async function getWorkflows(
  params?: Record<string, string | number | undefined>,
): Promise<Paged<WorkflowRow>> {
  const data = await dashGet("/api/dashboard/workflows", params);
  return { rows: extractList(data).map(normalizeWorkflowRow), pagination: extractPagination(data) };
}

export interface WorkflowDetailResult {
  workflow: WorkflowRow;
  recentExecutions: ExecRow[];
}

// GET /api/dashboard/workflows/:workflowId
export async function getWorkflowDetail(workflowId: string): Promise<WorkflowDetailResult> {
  const data = await dashGet(`/api/dashboard/workflows/${encodeURIComponent(workflowId)}`);
  const body = extractObject(data);
  const wfRaw = isRecord(body.workflow) ? body.workflow : body;
  const recentRaw = Array.isArray(body.recentExecutions)
    ? body.recentExecutions
    : Array.isArray(body.recent_executions)
      ? body.recent_executions
      : [];
  return {
    workflow: normalizeWorkflowRow({ ...wfRaw, workflow_id: pick(wfRaw, "workflow_id", "workflowId") ?? workflowId }),
    recentExecutions: recentRaw.filter(isRecord).map(normalizeExecRow),
  };
}

// GET /api/dashboard/recent-errors
export async function getRecentErrors(
  params?: Record<string, string | number | undefined>,
): Promise<Paged<ExecRow>> {
  const data = await dashGet("/api/dashboard/recent-errors", params);
  const rows = extractList(data).map((o) => normalizeExecRow({ ...o, has_error: true }));
  return { rows, pagination: extractPagination(data) };
}

// GET /api/executions (single page) — used by Overview's recent table.
export async function getExecutionListPage(
  params?: Record<string, string | number | undefined>,
): Promise<ExecRow[]> {
  const data = await requestJson<Record<string, unknown>>("list", "/api/executions", params);
  return extractList(data).map(normalizeExecRow);
}

/* ---------------- dataset (cursor pagination) ---------------- */

// The list endpoint is cursor-based ({ items, pagination: { nextCursor, pageSize,
// hasMore } }) and does NOT support page numbers or dashboard aggregates. We
// fetch a bounded window of executions once and derive stats/workflows/errors
// and all client-side filters from it.
export async function getExecutionsDataset(maxItems = 1000): Promise<ExecRow[]> {
  const out: Record<string, unknown>[] = [];
  let cursor: string | undefined;
  const pageSize = 200;
  for (let i = 0; i < 12 && out.length < maxItems; i++) {
    const data = await requestJson<Record<string, unknown>>("list", "/api/executions", {
      pageSize,
      cursor,
    });
    if (!data) break;
    const items = extractList(data);
    if (items.length === 0) break;
    out.push(...items);
    const pag = (isRecord(data) && isRecord(data.pagination) ? data.pagination : {}) as Record<
      string,
      unknown
    >;
    const next = pick<string | number>(pag, "nextCursor", "next_cursor", "cursor");
    const hasMore = pick<boolean>(pag, "hasMore", "has_more", "hasNext");
    if (!hasMore || next === undefined) break;
    cursor = String(next);
  }
  return out.slice(0, maxItems).map(normalizeExecRow);
}

export interface ExecFilters {
  search?: string;
  status?: string; // StatusKind or ""
  archiveStatus?: string; // "pending" | "archived" | ""
  workflow?: string; // exact workflowName match or ""
  from?: string; // yyyy-mm-dd
  to?: string; // yyyy-mm-dd
}

function rowTime(r: ExecRow): number | undefined {
  const t = r.createdAt ?? r.startedAt;
  if (!t) return undefined;
  const ms = new Date(t).getTime();
  return isNaN(ms) ? undefined : ms;
}

export function filterExecRows(rows: ExecRow[], f: ExecFilters): ExecRow[] {
  const s = (f.search ?? "").toLowerCase().trim();
  const fromT = f.from ? new Date(`${f.from}T00:00:00`).getTime() : undefined;
  const toT = f.to ? new Date(`${f.to}T23:59:59`).getTime() : undefined;
  return rows.filter((r) => {
    if (
      s &&
      !(
        r.id.toLowerCase().includes(s) ||
        r.workflowName.toLowerCase().includes(s) ||
        (r.workflowId ?? "").toLowerCase().includes(s)
      )
    )
      return false;
    if (f.status && statusKind(r.status) !== f.status) return false;
    if (
      f.archiveStatus &&
      String(r.archiveStatus ?? "").toLowerCase() !== f.archiveStatus.toLowerCase()
    )
      return false;
    if (f.workflow && r.workflowName !== f.workflow) return false;
    if (fromT !== undefined || toT !== undefined) {
      const t = rowTime(r);
      if (t === undefined) return false;
      if (fromT !== undefined && t < fromT) return false;
      if (toT !== undefined && t > toT) return false;
    }
    return true;
  });
}

export interface DashboardStats {
  total: number;
  archived: number;
  pending: number;
  failures: number;
  success: number;
  failureRate: number;
  successRate: number;
  averageDuration: number;
  largePending?: number;
  totalStorageBytes?: number;
  archivedToday?: number;
}

export function computeStats(rows: ExecRow[]): DashboardStats {
  const total = rows.length;
  let archived = 0;
  let pending = 0;
  let failures = 0;
  let success = 0;
  let durSum = 0;
  let durCount = 0;
  for (const r of rows) {
    const a = String(r.archiveStatus ?? "").toLowerCase();
    if (a === "archived") archived++;
    else if (a === "pending") pending++;
    if (r.hasError || statusKind(r.status) === "error") failures++;
    else if (statusKind(r.status) === "success") success++;
    if (r.durationMs !== undefined) {
      durSum += r.durationMs;
      durCount++;
    }
  }
  return {
    total,
    archived,
    pending,
    failures,
    success,
    failureRate: total ? (failures / total) * 100 : 0,
    successRate: total ? (success / total) * 100 : 0,
    averageDuration: durCount ? durSum / durCount : 0,
  };
}

export function aggregateWorkflows(rows: ExecRow[]): WorkflowRow[] {
  const map = new Map<
    string,
    { name: string; count: number; success: number; failures: number; durSum: number; durCount: number; last?: string; archiveStatus?: string }
  >();
  for (const r of rows) {
    const id = r.workflowId || r.workflowName;
    const entry =
      map.get(id) ?? { name: r.workflowName, count: 0, success: 0, failures: 0, durSum: 0, durCount: 0 };
    entry.count++;
    if (r.hasError || statusKind(r.status) === "error") entry.failures++;
    else if (statusKind(r.status) === "success") entry.success++;
    if (r.durationMs !== undefined) {
      entry.durSum += r.durationMs;
      entry.durCount++;
    }
    const t = r.startedAt ?? r.createdAt;
    if (t && (!entry.last || new Date(t).getTime() > new Date(entry.last).getTime())) entry.last = t;
    if (r.archiveStatus) entry.archiveStatus = r.archiveStatus;
    map.set(id, entry);
  }
  return Array.from(map.entries()).map(([id, e]) => ({
    id,
    name: e.name,
    count: e.count,
    successRate: e.count ? (e.success / e.count) * 100 : 0,
    failureRate: e.count ? (e.failures / e.count) * 100 : 0,
    avgDuration: e.durCount ? e.durSum / e.durCount : 0,
    lastExecution: e.last,
    archiveStatus: e.archiveStatus,
    raw: {},
  }));
}

export function sortByTimeDesc(rows: ExecRow[]): ExecRow[] {
  return [...rows].sort((a, b) => {
    const ta = new Date(a.startedAt ?? a.createdAt ?? 0).getTime();
    const tb = new Date(b.startedAt ?? b.createdAt ?? 0).getTime();
    return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
  });
}

/* ---------------- generic extraction ---------------- */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function pick<T = unknown>(o: Record<string, unknown>, ...keys: string[]): T | undefined {
  for (const k of keys) {
    if (o && o[k] !== undefined && o[k] !== null) return o[k] as T;
  }
  return undefined;
}

export function unwrapApiData(data: unknown): unknown {
  if (isRecord(data) && "success" in data && data.data !== undefined) return data.data;
  return data;
}

export function extractList(data: unknown): Record<string, unknown>[] {
  const body = unwrapApiData(data);
  if (Array.isArray(body)) return body.filter(isRecord);
  if (isRecord(body)) {
    for (const key of [
      "executions",
      "workflows",
      "errors",
      "recentErrors",
      "recent_errors",
      "results",
      "items",
      "rows",
    ]) {
      if (Array.isArray(body[key])) return (body[key] as unknown[]).filter(isRecord);
    }
    if (Array.isArray(body.data)) return body.data.filter(isRecord);
    if (isRecord(body.data)) {
      for (const key of ["executions", "workflows", "errors", "items", "rows"]) {
        if (Array.isArray(body.data[key])) return (body.data[key] as unknown[]).filter(isRecord);
      }
    }
  }
  return [];
}

export function extractObject(data: unknown): Record<string, unknown> {
  const body = unwrapApiData(data);
  if (Array.isArray(body)) return (body.find(isRecord) ?? {}) as Record<string, unknown>;
  if (isRecord(body)) return body;
  return {};
}

export function extractNumber(o: unknown): number | undefined {
  const n = Number(o);
  return isNaN(n) ? undefined : n;
}

export function extractPagination(data: unknown): {
  total?: number;
  page?: number;
  pageSize?: number;
  hasNext?: boolean;
} {
  const body = extractObject(data);
  const meta =
    (pick<Record<string, unknown>>(body, "pagination", "pageInfo", "page_info", "meta") ??
      body) as Record<string, unknown>;
  const total = extractNumber(pick(meta, "total", "totalCount", "total_count", "count"));
  const page = extractNumber(pick(meta, "page", "currentPage", "current_page"));
  const pageSize = extractNumber(pick(meta, "pageSize", "page_size", "limit", "perPage"));
  const explicitHasNext = pick<boolean>(meta, "hasNext", "has_next", "hasMore", "has_more");
  return {
    total,
    page,
    pageSize,
    hasNext:
      explicitHasNext ??
      (total !== undefined && page !== undefined && pageSize !== undefined
        ? page * pageSize < total
        : undefined),
  };
}

/* ---------------- formatting ---------------- */

export function fmtNumber(n?: number): string {
  if (n === undefined || n === null || isNaN(n)) return "—";
  return n.toLocaleString("en-US");
}

export function fmtTime(iso?: string | number): string {
  if (iso === undefined || iso === null || iso === "") return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function fmtDuration(ms?: number): string {
  if (ms === undefined || ms === null || isNaN(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export function fmtPercent(n?: number): string {
  if (n === undefined || n === null || isNaN(n)) return "—";
  return `${n.toFixed(1)}%`;
}

export function fmtBytes(bytes?: number): string {
  if (bytes === undefined || bytes === null || isNaN(bytes)) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/* ---------------- status ---------------- */

export type StatusKind = "success" | "error" | "running" | "pending" | "unknown";

export function statusKind(status?: string): StatusKind {
  const s = String(status ?? "").toLowerCase();
  if (["success", "succeeded", "finished", "ok", "completed"].includes(s)) return "success";
  if (["error", "failed", "crashed", "failure"].includes(s)) return "error";
  if (["running", "started", "in_progress"].includes(s)) return "running";
  if (["pending", "queued", "waiting", "new"].includes(s)) return "pending";
  return "unknown";
}

export function statusMeta(status?: string): { kind: StatusKind; dot: string; text: string; label: string } {
  const kind = statusKind(status);
  const map: Record<StatusKind, { dot: string; text: string; label: string }> = {
    success: { dot: "bg-success", text: "text-success", label: "Success" },
    error: { dot: "bg-error", text: "text-error", label: "Error" },
    running: { dot: "bg-node-accent", text: "text-node-accent", label: "Running" },
    pending: { dot: "bg-warning/70", text: "text-warning/90", label: "Pending" },
    unknown: { dot: "bg-muted-foreground", text: "text-muted-foreground", label: status || "Unknown" },
  };
  return { kind, ...map[kind] };
}

/* ---------------- execution row normalization ---------------- */

export interface ExecRow {
  id: string;
  workflowName: string;
  workflowId?: string;
  status?: string;
  startedAt?: string;
  stoppedAt?: string;
  durationMs?: number;
  archiveStatus?: string;
  errorMessage?: string;
  hasError: boolean;
  driveFileId?: string;
  createdAt?: string;
  mode?: string;
  version?: string | number;
  raw: Record<string, unknown>;
}

export function normalizeExecRow(o: Record<string, unknown>): ExecRow {
  const wf = (pick<Record<string, unknown>>(o, "workflowData", "workflow") ?? {}) as Record<string, unknown>;
  const started = pick<string>(o, "started_at", "startedAt", "started");
  const stopped = pick<string>(o, "stopped_at", "stoppedAt", "stopped", "finishedAt");
  let durationMs = extractNumber(
    pick(o, "duration_ms", "durationMs", "duration", "runTime", "executionTime"),
  );
  if (durationMs === undefined && started && stopped) {
    const s = new Date(started).getTime();
    const e = new Date(stopped).getTime();
    if (!isNaN(s) && !isNaN(e)) durationMs = Math.max(0, e - s);
  }
  const errObj = pick<Record<string, unknown>>(o, "error");
  const errorMessage =
    pick<string>(o, "error_message", "errorMessage", "message") ??
    (errObj ? (errObj.message as string) : undefined);
  const status =
    pick<string>(o, "status") ??
    (pick<boolean>(o, "has_error", "hasError") ? "error" : undefined) ??
    (pick<boolean>(o, "finished") ? "success" : undefined);
  const hasError = Boolean(pick(o, "has_error", "hasError")) || statusKind(status) === "error" || !!errorMessage;
  return {
    id: String(pick(o, "execution_id", "executionId", "id", "_id") ?? ""),
    workflowName:
      pick<string>(o, "workflow_name", "workflowName", "name") ??
      (pick<string>(wf, "name") as string) ??
      "Workflow",
    workflowId: pick<string>(o, "workflow_id", "workflowId") ?? pick<string>(wf, "id"),
    status,
    startedAt: started,
    stoppedAt: stopped,
    durationMs,
    archiveStatus: pick<string>(o, "archive_status", "archiveStatus", "archived") as string,
    errorMessage,
    hasError,
    driveFileId: pick<string>(o, "drive_file_id", "driveFileId"),
    createdAt: pick<string>(o, "created_at", "createdAt"),
    mode: pick<string>(o, "mode"),
    version: pick<string | number>(o, "version", "workflow_version", "workflowVersion"),
    raw: o,
  };
}

/* ---------------- workflow row normalization ---------------- */

export interface WorkflowRow {
  id: string;
  name: string;
  count: number;
  successRate: number;
  failureRate?: number;
  avgDuration: number;
  lastExecution?: string;
  archiveStatus?: string;
  raw: Record<string, unknown>;
}

export function normalizeWorkflowRow(o: Record<string, unknown>): WorkflowRow {
  const wf = (pick<Record<string, unknown>>(o, "workflow", "workflowData") ?? {}) as Record<string, unknown>;
  const count =
    extractNumber(pick(o, "execution_count", "executionCount", "count", "executions", "total")) ?? 0;
  const failureCount = extractNumber(pick(o, "failure_count", "failureCount"));
  const successRate = extractNumber(pick(o, "success_rate", "successRate")) ?? 0;
  return {
    id: String(pick(o, "workflow_id", "workflowId", "id", "_id") ?? pick(wf, "id") ?? ""),
    name:
      pick<string>(o, "workflow_name", "workflowName", "name") ??
      (pick<string>(wf, "name") as string) ??
      "Workflow",
    count,
    successRate,
    failureRate:
      extractNumber(pick(o, "failure_rate", "failureRate")) ??
      (failureCount !== undefined && count ? (failureCount / count) * 100 : 100 - successRate),
    avgDuration:
      extractNumber(
        pick(o, "average_duration_ms", "avg_duration_ms", "averageDuration", "avgDuration", "avg_duration"),
      ) ?? 0,
    lastExecution: pick<string>(
      o,
      "last_execution_at",
      "last_execution",
      "lastExecution",
      "lastExecutedAt",
      "lastRun",
    ),
    archiveStatus: pick<string>(o, "archive_status", "archiveStatus", "last_archive_status"),
    raw: o,
  };
}

/* ---------------- execution detail normalization ---------------- */

export interface ExecutionDetailParts {
  response: unknown;
  payload: Record<string, unknown>;
  metadata: Record<string, unknown>;
  parsedExecution: unknown;
  workflow?: Record<string, unknown>;
  executionGraph?: Record<string, unknown>;
  rawJson: unknown;
  execution: N8nExecution;
  row: ExecRow;
}

function firstRecord(o: Record<string, unknown>, ...keys: string[]): Record<string, unknown> | undefined {
  for (const key of keys) {
    const v = o[key];
    if (isRecord(v)) return v;
  }
  return undefined;
}

function arrayValue(o: Record<string, unknown>, ...keys: string[]): unknown[] | undefined {
  for (const key of keys) {
    if (Array.isArray(o[key])) return o[key] as unknown[];
  }
  return undefined;
}

function refName(ref: unknown, idToName: Map<string, string>): string | undefined {
  if (typeof ref === "string" || typeof ref === "number") {
    const value = String(ref);
    return idToName.get(value) ?? value;
  }
  if (isRecord(ref)) {
    const value = String(pick(ref, "name", "node", "nodeName", "id") ?? "");
    return idToName.get(value) ?? (value || undefined);
  }
  return undefined;
}

function connectionsFromEdges(
  edges: unknown[] | undefined,
  nodes: N8nNode[],
): N8nWorkflowData["connections"] {
  const connections: N8nWorkflowData["connections"] = {};
  if (!edges?.length) return connections;
  const idToName = new Map(nodes.flatMap((n) => [[n.id, n.name] as const, [n.name, n.name] as const]));
  for (const edge of edges) {
    if (!isRecord(edge)) continue;
    const source = refName(pick(edge, "source", "from", "sourceNode", "fromNode"), idToName);
    const target = refName(pick(edge, "target", "to", "targetNode", "toNode", "node"), idToName);
    if (!source || !target) continue;
    const outputIndex = extractNumber(pick(edge, "sourceIndex", "outputIndex", "output", "index")) ?? 0;
    const inputIndex = extractNumber(pick(edge, "targetIndex", "inputIndex", "input")) ?? 0;
    connections[source] ??= { main: [] };
    connections[source].main ??= [];
    connections[source].main[outputIndex] ??= [];
    (connections[source].main[outputIndex] as N8nConnectionTarget[]).push({
      node: target,
      type: "main",
      index: inputIndex,
    });
  }
  return connections;
}

function workflowDataFromParts({
  row,
  candidate,
  workflow,
  graph,
}: {
  row: ExecRow;
  candidate: Record<string, unknown>;
  workflow?: Record<string, unknown>;
  graph?: Record<string, unknown>;
}): N8nWorkflowData {
  const candidateWorkflow = firstRecord(candidate, "workflowData", "workflow");
  const wf = workflow ?? candidateWorkflow ?? firstRecord(graph ?? {}, "workflowData", "workflow") ?? {};
  const graphNodes = arrayValue(graph ?? {}, "nodes");
  const nodes = (arrayValue(wf, "nodes") ?? graphNodes ?? []) as N8nNode[];
  const directConnections =
    pick<N8nWorkflowData["connections"]>(wf, "connections") ??
    pick<N8nWorkflowData["connections"]>(graph ?? {}, "connections");
  return {
    id: String(pick(wf, "id") ?? row.workflowId ?? ""),
    name: String(pick(wf, "name") ?? row.workflowName ?? "Workflow"),
    active: pick<boolean>(wf, "active"),
    nodes,
    connections:
      directConnections && !Array.isArray(directConnections)
        ? directConnections
        : connectionsFromEdges(arrayValue(graph ?? {}, "edges", "connections"), nodes),
    settings: pick<Record<string, unknown>>(wf, "settings"),
  };
}

export function extractExecutionDetail(data: unknown): ExecutionDetailParts {
  // The detail webhook responds with the real n8n export shape:
  //   { success, execution: {<CockroachDB metadata>}, data: {<full n8n JSON>} }
  // where `data` = { executionId, workflowData, executionData } and
  // `executionData` is a `flatted`-encoded array holding resultData.runData.
  const root = isRecord(data) ? data : {};

  // 1. Metadata block — powers the header + Overview/Metadata tabs.
  const metadata = firstRecord(root, "execution", "metadata") ?? {};

  // 2. Full execution payload — powers the graph + JSON tabs. Falls back to
  //    older/flatter shapes so previously-archived responses still render.
  const full =
    firstRecord(root, "data") ??
    (root.workflowData || root.executionData ? root : undefined) ??
    root;

  // Row: metadata wins, but back-fill from the full payload when a field is
  // only present there (e.g. workflow name/id embedded in workflowData).
  const row = normalizeExecRow({ ...full, ...metadata });

  const workflow = firstRecord(full, "workflow", "workflowData");
  const executionGraph = firstRecord(full, "execution_graph", "executionGraph", "graph");

  const execLike: Record<string, unknown> = {
    ...full,
    id: row.id || String(pick(full, "id", "executionId", "execution_id") ?? ""),
    workflowId: row.workflowId ?? pick(full, "workflowId", "workflow_id"),
    status: row.status ?? pick(full, "status"),
    finished: pick(metadata, "finished") ?? pick(full, "finished"),
    mode: row.mode ?? pick(full, "mode") ?? "manual",
    createdAt: row.createdAt ?? pick(full, "createdAt", "created_at") ?? row.startedAt ?? "",
    startedAt: row.startedAt ?? pick(full, "startedAt", "started_at") ?? "",
    stoppedAt: row.stoppedAt ?? pick(full, "stoppedAt", "stopped_at") ?? "",
  };

  // rehydrateExecution understands both the expanded ({data:{resultData}}) and
  // the flatted (executionData array) shapes, so let it do the heavy lifting.
  const execution = normalizeExecution(rehydrateExecution(execLike));

  return {
    response: data,
    payload: full,
    metadata,
    parsedExecution: full,
    workflow,
    executionGraph,
    rawJson: data,
    execution,
    row: normalizeExecRow({
      ...full,
      ...metadata,
      workflowData: execution.workflowData,
      duration_ms: row.durationMs,
    }),
  };
}
