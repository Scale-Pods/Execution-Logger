// Shared client + types for the n8n Analytics Dashboard.
//
// Every call is proxied through the same `archiveProxy` server function used by
// the Execution Archive (scope "analytics" -> ANALYTICS_BASE), so:
//   - the webhook base URL never ships to the client,
//   - every request still requires an unlocked site session, and
//   - we do NOT duplicate any fetch logic (we build on `analyticsGet`).
//
// The upstream webhook shapes are not strictly contracted, so — exactly like
// archive-api.ts — every field is read defensively via `pick`/`extractNumber`
// and multiple key spellings (camelCase + snake_case), keeping the raw payload
// around so nothing is silently lost.

import {
  analyticsGet,
  isRecord,
  pick,
  extractNumber,
  unwrapApiData,
  extractObject,
} from "./archive-api";

/* ============================================================
 * Query parameters
 * ============================================================ */

export type AnalyticsSort =
  | "executions_desc"
  | "executions_asc"
  | "size_desc"
  | "size_asc";

export interface AnalyticsParams {
  /** Look-back window in days. Default 14, hard-capped at 90 by clampDays(). */
  days?: number;
  /** Row limit for top-N lists. Default 20. */
  limit?: number;
  sort?: AnalyticsSort;
  /** Ask upstream for previous-period deltas. */
  compare?: boolean;
  /** @deprecated No longer sent — dashboard always returns global analytics. */
  workflow_id?: never;
}

export const DEFAULT_DAYS = 14;
export const MAX_DAYS = 90;
export const DEFAULT_LIMIT = 20;
export const DEFAULT_SORT: AnalyticsSort = "executions_desc";

export function clampDays(days?: number): number {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAYS;
  return Math.min(Math.round(n), MAX_DAYS);
}

function toQuery(p: AnalyticsParams | undefined): Record<string, string | number | undefined> {
  const params = p ?? {};
  return {
    days: clampDays(params.days),
    limit: params.limit ?? DEFAULT_LIMIT,
    sort: params.sort ?? DEFAULT_SORT,
    compare: params.compare === undefined ? undefined : String(params.compare),
  };
}

type Section = "overview" | "trends" | "inspect";

async function fetchSection(section: Section, params?: AnalyticsParams): Promise<unknown> {
  return analyticsGet(`/api/analytics/${section}`, toQuery(params));
}

/* ============================================================
 * Generic value extraction helpers (built on archive-api)
 * ============================================================ */

/** Read the first present numeric field across many key spellings. */
function num(o: Record<string, unknown>, ...keys: string[]): number | undefined {
  return extractNumber(pick(o, ...keys));
}

/** Read the first present string field across many key spellings. */
function str(o: Record<string, unknown>, ...keys: string[]): string | undefined {
  const v = pick(o, ...keys);
  if (v === undefined || v === null) return undefined;
  return String(v);
}

/** Pull a nested record for a section that may be wrapped under a key. */
function section(root: Record<string, unknown>, ...keys: string[]): Record<string, unknown> {
  const found = pick<Record<string, unknown>>(root, ...keys);
  return isRecord(found) ? found : root;
}

/**
 * Locate an array of rows under any of the provided keys, tolerating the common
 * `{ success, data: {...} }` envelope and one level of nesting.
 */
function listUnder(data: unknown, ...keys: string[]): Record<string, unknown>[] {
  const body = unwrapApiData(data);
  const scan = (o: unknown): Record<string, unknown>[] | undefined => {
    if (!isRecord(o)) return undefined;
    for (const k of keys) {
      if (Array.isArray(o[k])) return (o[k] as unknown[]).filter(isRecord);
    }
    return undefined;
  };
  if (Array.isArray(body)) return body.filter(isRecord);
  const direct = scan(body);
  if (direct) return direct;
  if (isRecord(body) && isRecord(body.data)) {
    const nested = scan(body.data);
    if (nested) return nested;
  }
  return [];
}

/* ============================================================
 * Time-series buckets (shared by trends charts)
 * ============================================================ */

export interface Bucket {
  /** X-axis label (day, hour, weekday, HH:MM …). */
  label: string;
  /** Primary series value. */
  value: number;
  /** Optional second series (e.g. archived vs executed on the same day). */
  secondary?: number;
}

const LABEL_KEYS = [
  "label",
  "day",
  "date",
  "hour",
  "weekday",
  "day_of_week",
  "dayOfWeek",
  "bucket",
  "slot",
  "time",
  "period",
  "name",
  "key",
  "x",
];

const VALUE_KEYS = [
  "value",
  "count",
  "executions",
  "execution_count",
  "executionCount",
  "total",
  "runs",
  "y",
];

const SECONDARY_KEYS = [
  "archived",
  "archived_count",
  "archivedCount",
  "secondary",
  "failures",
  "failure_count",
  "errors",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function labelFor(o: Record<string, unknown>): string {
  const raw = pick(o, ...LABEL_KEYS);
  if (raw === undefined || raw === null) return "";
  // Numeric weekday index -> short name.
  if ((("weekday" in o) || ("day_of_week" in o) || ("dayOfWeek" in o)) && typeof raw !== "string") {
    const idx = Number(raw);
    if (Number.isInteger(idx) && idx >= 0 && idx <= 6) return WEEKDAYS[idx];
  }
  return String(raw);
}

export function toBuckets(rows: Record<string, unknown>[]): Bucket[] {
  return rows.map((o) => ({
    label: labelFor(o),
    value: num(o, ...VALUE_KEYS) ?? 0,
    secondary: num(o, ...SECONDARY_KEYS),
  }));
}

/** Some series arrive as a plain map { "Mon": 12, "09": 3 }. Normalize those. */
export function mapToBuckets(value: unknown): Bucket[] {
  if (Array.isArray(value)) return toBuckets(value.filter(isRecord));
  if (isRecord(value)) {
    return Object.entries(value).map(([label, v]) => ({
      label,
      value: extractNumber(v) ?? 0,
    }));
  }
  return [];
}

/* ============================================================
 * Overview
 * ============================================================ */

export interface LargestTable {
  name: string;
  bytes?: number;
  rows?: number;
}

export interface TrendDelta {
  value: number;
  /** Positive = up vs previous period. */
  changePct?: number;
}

export interface AnalyticsOverview {
  databaseSizeBytes?: number;
  storageBytes?: number;
  executionCount?: number;
  archivedCount?: number;
  pendingCount?: number;
  largePendingCount?: number;
  archivedSizeBytes?: number;
  largestExecutionBytes?: number;
  credentialCount?: number;
  workflowCount?: number;
  activeWorkflowCount?: number;
  averageRuntimeMs?: number;
  failureRate?: number;
  successRate?: number;
  failureCount?: number;
  successCount?: number;
  largestTables: LargestTable[];
  /** Optional previous-period comparison keyed by metric name (compare=true). */
  deltas: Record<string, TrendDelta>;
  generatedAt?: string;
  raw: Record<string, unknown>;
}

function normalizeTables(rows: Record<string, unknown>[]): LargestTable[] {
  return rows
    .map((o) => ({
      name:
        str(o, "table_name", "tableName", "name", "relation", "table", "label") ?? "table",
      // `value` before `size`: some payloads carry a numeric `value` (bytes) and
      // a human string `size` ("32 GB") side by side — prefer the number.
      bytes: num(o, "size_bytes", "sizeBytes", "bytes", "total_bytes", "value", "size"),
      rows: num(o, "row_count", "rowCount", "rows", "n_live_tup", "estimated_rows", "approx_rows"),
    }))
    .filter((t) => t.bytes !== undefined || t.rows !== undefined || t.name !== "table");
}

function normalizeDeltas(root: Record<string, unknown>): Record<string, TrendDelta> {
  const out: Record<string, TrendDelta> = {};
  const cmp = pick<Record<string, unknown>>(root, "comparison", "deltas", "changes", "trend");
  if (!isRecord(cmp)) return out;
  for (const [key, v] of Object.entries(cmp)) {
    if (isRecord(v)) {
      const value = num(v, "value", "current", "count") ?? 0;
      const changePct = num(v, "change_pct", "changePct", "pct", "delta_pct", "delta");
      out[key] = { value, changePct };
    } else {
      const n = extractNumber(v);
      if (n !== undefined) out[key] = { value: 0, changePct: n };
    }
  }
  return out;
}

export function normalizeOverview(data: unknown): AnalyticsOverview {
  const root = extractObject(data);
  const s = section(root, "overview", "metrics", "stats", "summary");
  const db = section(s, "database", "db");
  const storage = section(s, "storage");
  const largestTables = normalizeTables(
    listUnder(data, "largest_tables", "largestTables", "tables", "biggest_tables") ||
      listUnder(s, "largest_tables", "largestTables", "tables"),
  );

  return {
    databaseSizeBytes:
      num(s, "database_size_bytes", "databaseSizeBytes", "db_size_bytes", "database_size") ??
      num(db, "size_bytes", "sizeBytes", "total_bytes", "bytes"),
    storageBytes:
      num(s, "total_storage_bytes", "totalStorageBytes", "storage_bytes", "storageBytes") ??
      num(storage, "total_bytes", "bytes", "size_bytes"),
    executionCount: num(
      s,
      "execution_count",
      "executionCount",
      "executions",
      "total_executions",
      "totalExecutions",
    ),
    archivedCount: num(
      s,
      "archived_count",
      "archivedCount",
      "archived",
      "total_archived",
      "archive_archived",
      "total_archived_executions",
    ),
    pendingCount: num(s, "pending_count", "pendingCount", "pending", "total_pending", "archive_pending"),
    largePendingCount: num(
      s,
      "large_pending_count",
      "largePendingCount",
      "large_pending",
      "largePending",
      "archive_large_pending",
    ),
    archivedSizeBytes: num(
      s,
      "archived_size_bytes",
      "archivedSizeBytes",
      "total_archived_bytes",
      "archived_bytes",
    ),
    largestExecutionBytes: num(
      s,
      "largest_execution_bytes",
      "largestExecutionBytes",
      "largest_execution_size",
      "max_execution_bytes",
    ),
    credentialCount: num(s, "credential_count", "credentialCount", "credentials", "total_credentials"),
    workflowCount: num(s, "workflow_count", "workflowCount", "workflows", "total_workflows"),
    activeWorkflowCount: num(s, "active_workflow_count", "activeWorkflowCount", "active_workflows"),
    averageRuntimeMs: num(
      s,
      "average_runtime_ms",
      "averageRuntimeMs",
      "avg_runtime_ms",
      "average_duration_ms",
      "avg_duration_ms",
    ),
    failureRate: num(s, "failure_rate", "failureRate", "error_rate", "errorRate"),
    successRate: num(s, "success_rate", "successRate"),
    failureCount: num(s, "failure_count", "failureCount", "failed", "failed_executions", "errors"),
    successCount: num(s, "success_count", "successCount", "successful", "successful_executions"),
    largestTables,
    deltas: normalizeDeltas(s),
    generatedAt: str(root, "generated_at", "generatedAt", "timestamp", "as_of", "updated_at"),
    raw: root,
  };
}

/* ============================================================
 * Trends
 * ============================================================ */

export interface HourHighlight {
  hour: string;
  value: number;
}

export interface AnalyticsTrends {
  executionsPerDay: Bucket[];
  archivedPerDay: Bucket[];
  executionsPerHour: Bucket[];
  executionsPer30Min: Bucket[];
  weekdayDistribution: Bucket[];
  peakHours: HourHighlight[];
  quietHours: HourHighlight[];
  generatedAt?: string;
  raw: Record<string, unknown>;
}

function highlights(rows: Record<string, unknown>[]): HourHighlight[] {
  return rows.map((o) => ({
    hour: str(o, "hour", "label", "time", "slot", "name") ?? "",
    value: num(o, ...VALUE_KEYS) ?? 0,
  }));
}

export function normalizeTrends(data: unknown): AnalyticsTrends {
  const root = extractObject(data);
  const s = section(root, "trends", "data");

  const perDaySource =
    pick(s, "executions_per_day", "executionsPerDay", "daily", "per_day", "days") ??
    pick(root, "executions_per_day", "executionsPerDay");
  const archivedSource =
    pick(s, "archived_per_day", "archivedPerDay", "archived_daily") ??
    pick(root, "archived_per_day", "archivedPerDay");

  return {
    executionsPerDay: mapToBuckets(perDaySource),
    archivedPerDay: mapToBuckets(archivedSource),
    executionsPerHour: mapToBuckets(
      pick(s, "executions_per_hour", "executionsPerHour", "hourly", "per_hour", "hours"),
    ),
    executionsPer30Min: mapToBuckets(
      pick(
        s,
        "executions_per_30min",
        "executionsPer30Min",
        "every_30_min",
        "half_hourly",
        "per_30min",
        "thirty_min",
      ),
    ),
    weekdayDistribution: mapToBuckets(
      pick(s, "weekday_distribution", "weekdayDistribution", "by_weekday", "weekdays", "dow"),
    ),
    peakHours: highlights(listUnder(s, "peak_hours", "peakHours", "busiest_hours")),
    quietHours: highlights(listUnder(s, "quiet_hours", "quietHours", "idle_hours")),
    generatedAt: str(root, "generated_at", "generatedAt", "timestamp", "updated_at"),
    raw: root,
  };
}

/* ============================================================
 * Inspect
 * ============================================================ */

export interface WorkflowStat {
  id: string;
  name: string;
  executions: number;
  failures: number;
  failureRate: number;
  avgRuntimeMs?: number;
  maxRuntimeMs?: number;
  lastExecution?: string;
  raw: Record<string, unknown>;
}

export interface LargestArchivedExecution {
  executionId: string;
  workflowName: string;
  bytes?: number;
  createdAt?: string;
  raw: Record<string, unknown>;
}

export interface QueueHealth {
  pending?: number;
  archived?: number;
  processing?: number;
  failed?: number;
  largePending?: number;
}

export interface ArchiveHealth {
  pending?: number;
  largePending?: number;
  archived?: number;
  avgExecutionBytes?: number;
  largestExecutionBytes?: number;
  totalArchivedBytes?: number;
}

export interface AnalyticsInspect {
  topWorkflows: WorkflowStat[];
  slowWorkflows: WorkflowStat[];
  largestArchived: LargestArchivedExecution[];
  percentiles: Percentiles;
  queueHealth: QueueHealth;
  archiveHealth: ArchiveHealth;
  /** Present when the request was scoped to a single workflow_id. */
  workflow?: WorkflowStat;
  failureHistory: Bucket[];
  /** Largest Postgres tables, sourced from inspect.storage_health.largest_tables. */
  storageTables: LargestTable[];
  generatedAt?: string;
  raw: Record<string, unknown>;
}

function normalizeWorkflowStat(o: Record<string, unknown>): WorkflowStat {
  const wf = (pick<Record<string, unknown>>(o, "workflow", "workflowData") ?? {}) as Record<
    string,
    unknown
  >;
  const executions =
    num(o, "executions", "execution_count", "executionCount", "count", "runs", "total") ?? 0;
  const failures = num(o, "failures", "failure_count", "failureCount", "errors", "error_count") ?? 0;
  const explicitRate = num(o, "failure_rate", "failureRate", "error_rate");
  return {
    id: str(o, "workflow_id", "workflowId", "id", "_id") ?? str(wf, "id") ?? "",
    name: str(o, "workflow_name", "workflowName", "name") ?? str(wf, "name") ?? "Workflow",
    executions,
    failures,
    failureRate: explicitRate ?? (executions ? (failures / executions) * 100 : 0),
    avgRuntimeMs: num(
      o,
      "avg_runtime_ms",
      "avgRuntimeMs",
      "average_runtime_ms",
      "average_duration_ms",
      "avg_duration_ms",
      "mean_runtime_ms",
    ),
    maxRuntimeMs: num(o, "max_runtime_ms", "maxRuntimeMs", "max_duration_ms", "p100_ms"),
    lastExecution: str(o, "last_execution_at", "lastExecution", "last_run", "last_execution"),
    raw: o,
  };
}

function normalizePercentiles(o: Record<string, unknown>): Percentiles {
  return {
    p50: num(o, "p50", "p50_ms", "median", "median_ms", "p50Ms"),
    p90: num(o, "p90", "p90_ms", "p90Ms"),
    p95: num(o, "p95", "p95_ms", "p95Ms"),
    p99: num(o, "p99", "p99_ms", "p99Ms"),
    avg: num(o, "avg", "avg_ms", "average", "mean", "average_ms", "mean_ms"),
    max: num(o, "max", "max_ms", "maximum", "p100"),
    min: num(o, "min", "min_ms", "minimum"),
  };
}

export function normalizeInspect(data: unknown): AnalyticsInspect {
  const root = extractObject(data);
  const s = section(root, "inspect", "data");

  const perf = section(
    s,
    "performance",
    "percentiles",
    "runtime",
    "runtime_stats",
    "runtimeStats",
    "runtimes",
  );

  const queueSrc = section(s, "queue_health", "queueHealth", "queue");
  const archiveSrc = section(s, "archive_health", "archiveHealth", "archive");
  const storageSrc = section(s, "storage_health", "storageHealth", "storage");

  const singleWf = pick<Record<string, unknown>>(s, "workflow");

  return {
    topWorkflows: listUnder(s, "top_workflows", "topWorkflows", "workflows", "most_active").map(
      normalizeWorkflowStat,
    ),
    slowWorkflows: listUnder(s, "slow_workflows", "slowWorkflows", "slowest", "slowest_workflows").map(
      normalizeWorkflowStat,
    ),
    largestArchived: listUnder(
      s,
      "largest_archived",
      "largestArchived",
      "largest_executions",
      "biggest_executions",
    ).map((o) => ({
      executionId: str(o, "execution_id", "executionId", "id", "_id") ?? "",
      workflowName: str(o, "workflow_name", "workflowName", "name") ?? "Workflow",
      bytes: num(o, "size_bytes", "sizeBytes", "bytes", "size"),
      createdAt: str(o, "created_at", "createdAt", "started_at", "startedAt"),
      raw: o,
    })),
    percentiles: normalizePercentiles(perf),
    queueHealth: {
      pending: num(queueSrc, "pending", "pending_count", "queued"),
      archived: num(queueSrc, "archived", "archived_count", "done"),
      processing: num(queueSrc, "processing", "in_progress", "running"),
      failed: num(queueSrc, "failed", "failed_count", "errors"),
      largePending: num(queueSrc, "large_pending", "largePending", "large_pending_count"),
    },
    archiveHealth: {
      pending: num(archiveSrc, "pending", "pending_count"),
      largePending: num(archiveSrc, "large_pending", "largePending", "large_pending_count"),
      archived: num(archiveSrc, "archived", "archived_count"),
      avgExecutionBytes: num(
        archiveSrc,
        "avg_execution_bytes",
        "average_execution_bytes",
        "avg_size_bytes",
        "average_size_bytes",
      ),
      largestExecutionBytes: num(
        archiveSrc,
        "largest_execution_bytes",
        "largestExecutionBytes",
        "max_execution_bytes",
      ),
      totalArchivedBytes: num(
        archiveSrc,
        "total_archived_bytes",
        "totalArchivedBytes",
        "archived_size_bytes",
      ),
    },
    workflow: isRecord(singleWf) ? normalizeWorkflowStat(singleWf) : undefined,
    failureHistory: mapToBuckets(
      pick(s, "failure_history", "failureHistory", "failures_per_day", "failures_over_time"),
    ),
    storageTables: normalizeTables(
      listUnder(storageSrc, "largest_tables", "largestTables", "tables", "biggest_tables"),
    ),
    generatedAt: str(root, "generated_at", "generatedAt", "timestamp", "updated_at"),
    raw: root,
  };
}

/* ============================================================
 * Public fetchers (typed)
 * ============================================================ */

export async function fetchAnalyticsOverview(params?: AnalyticsParams): Promise<AnalyticsOverview> {
  return normalizeOverview(await fetchSection("overview", params));
}

export async function fetchAnalyticsTrends(params?: AnalyticsParams): Promise<AnalyticsTrends> {
  return normalizeTrends(await fetchSection("trends", params));
}

export async function fetchAnalyticsInspect(params?: AnalyticsParams): Promise<AnalyticsInspect> {
  return normalizeInspect(await fetchSection("inspect", params));
}
