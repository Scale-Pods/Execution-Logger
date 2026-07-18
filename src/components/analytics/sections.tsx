// Dashboard sections for the Analytics page. Each section is a pure presenter:
// it receives an already-fetched (normalized) payload plus the query's async
// flags, and renders loading / error / empty states *independently* so a single
// failing endpoint never blanks the whole dashboard.

import * as React from "react";
import {
  Activity,
  Archive,
  AlertTriangle,
  Clock,
  Database,
  GitBranch,
  HardDrive,
  KeyRound,
  Layers,
  TrendingUp,
  Zap,
} from "lucide-react";
import { fmtBytes, fmtNumber, fmtPercent } from "@/lib/archive-api";
import type {
  AnalyticsOverview,
  AnalyticsTrends,
  AnalyticsInspect,
  Bucket,
  TrendDelta,
} from "@/lib/analytics";
import {
  DashboardGrid,
  SectionHeader,
  MetricCard,
  ChartCard,
} from "./primitives";
import { AreaTrend, ColumnSeries, HorizontalBars, PieBreakdown } from "./charts";
import { AnalyticsTable } from "./AnalyticsTable";

/* Shared async-flag shape passed from each useQuery result. */
export interface AsyncFlags {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

function deltaPct(deltas: Record<string, TrendDelta>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const d = deltas[k];
    if (d && d.changePct !== undefined) return d.changePct;
  }
  return undefined;
}

function mergeBuckets(primary: Bucket[], secondary: Bucket[]): Bucket[] {
  if (secondary.length === 0) return primary;
  const map = new Map<string, number>();
  for (const b of secondary) map.set(b.label, b.value);
  return primary.map((b) => ({ label: b.label, value: b.value, secondary: map.get(b.label) ?? 0 }));
}

/* ------------------------------------------------------------------ *
 * Hero
 * ------------------------------------------------------------------ */

export function HeroSection({
  days,
  generatedAt,
  lastRefreshed,
}: {
  days: number;
  generatedAt?: string;
  lastRefreshed: Date | null;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-gradient-to-br from-card to-card/40 px-5 py-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Activity className="h-4 w-4" />
          </span>
          Analytics
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          n8n execution &amp; archive insights · last {days} days
        </p>
      </div>
      <div className="text-right text-xs text-muted-foreground">
        {lastRefreshed && (
          <div>
            Refreshed{" "}
            {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </div>
        )}
        {generatedAt && <div className="text-[11px] opacity-70">Data as of {generatedAt}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * KPI (overview)
 * ------------------------------------------------------------------ */

export function KpiSection({
  overview,
  flags,
}: {
  overview?: AnalyticsOverview;
  flags: AsyncFlags;
}) {
  const d = overview?.deltas ?? {};
  const loading = flags.isLoading && !overview;

  if (flags.isError && !overview) {
    return (
      <ChartCard title="Key metrics" error onRetry={flags.onRetry} className="mt-1">
        <div />
      </ChartCard>
    );
  }

  return (
    <DashboardGrid cols={4} className="mt-1">
      <MetricCard
        label="Executions"
        icon={Zap}
        value={fmtNumber(overview?.executionCount)}
        changePct={deltaPct(d, "executions", "execution_count", "executionCount")}
        loading={loading}
      />
      <MetricCard
        label="Archived"
        icon={Archive}
        value={fmtNumber(overview?.archivedCount)}
        changePct={deltaPct(d, "archived", "archived_count", "archivedCount")}
        loading={loading}
      />
      <MetricCard
        label="Failure rate"
        icon={AlertTriangle}
        value={fmtPercent(overview?.failureRate)}
        accent={(overview?.failureRate ?? 0) >= 5 ? "error" : "default"}
        changePct={deltaPct(d, "failure_rate", "failureRate", "error_rate")}
        invertDelta
        loading={loading}
      />
      <MetricCard
        label="Workflows"
        icon={GitBranch}
        value={fmtNumber(overview?.workflowCount)}
        hint={
          overview?.activeWorkflowCount !== undefined
            ? `${fmtNumber(overview.activeWorkflowCount)} active`
            : undefined
        }
        loading={loading}
      />
      <MetricCard
        label="Database size"
        icon={Database}
        value={fmtBytes(overview?.databaseSizeBytes)}
        changePct={deltaPct(d, "database_size_bytes", "databaseSizeBytes", "db_size")}
        invertDelta
        loading={loading}
      />
      <MetricCard
        label="Pending"
        icon={Clock}
        value={fmtNumber(overview?.pendingCount)}
        accent={(overview?.largePendingCount ?? 0) > 0 ? "warning" : "default"}
        hint={
          overview?.largePendingCount !== undefined
            ? `${fmtNumber(overview.largePendingCount)} large`
            : undefined
        }
        loading={loading}
      />
      <MetricCard
        label="Credentials"
        icon={KeyRound}
        value={fmtNumber(overview?.credentialCount)}
        loading={loading}
      />
    </DashboardGrid>
  );
}

/* ------------------------------------------------------------------ *
 * Traffic (trends)
 * ------------------------------------------------------------------ */

export function TrafficSection({
  trends,
  flags,
}: {
  trends?: AnalyticsTrends;
  flags: AsyncFlags;
}) {
  const perDay = React.useMemo(
    () => mergeBuckets(trends?.executionsPerDay ?? [], trends?.archivedPerDay ?? []),
    [trends],
  );

  const commonState = {
    loading: flags.isLoading && !trends,
    error: flags.isError && !trends ? true : null,
    onRetry: flags.onRetry,
  };

  return (
    <>
      <SectionHeader title="Traffic" subtitle="Execution volume over time" icon={TrendingUp} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ChartCard
          title="Executions per day"
          subtitle="Executed vs archived"
          className="lg:col-span-2"
          {...commonState}
          empty={!commonState.loading && perDay.length === 0}
        >
          <AreaTrend data={perDay} />
        </ChartCard>

        <ChartCard
          title="Executions per hour"
          {...commonState}
          empty={!commonState.loading && (trends?.executionsPerHour.length ?? 0) === 0}
        >
          <ColumnSeries data={trends?.executionsPerHour ?? []} color="var(--chart-2)" />
        </ChartCard>

        <ChartCard
          title="Weekday distribution"
          {...commonState}
          empty={!commonState.loading && (trends?.weekdayDistribution.length ?? 0) === 0}
        >
          <ColumnSeries data={trends?.weekdayDistribution ?? []} color="var(--chart-4)" />
        </ChartCard>

        {(trends?.executionsPer30Min.length ?? 0) > 0 && (
          <ChartCard title="Executions per 30 min" className="lg:col-span-2" {...commonState}>
            <ColumnSeries data={trends?.executionsPer30Min ?? []} color="var(--chart-5)" />
          </ChartCard>
        )}
      </div>

      {/* peak / quiet hours */}
      {(trends?.peakHours.length || trends?.quietHours.length) && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <HourList title="Peak hours" icon={TrendingUp} rows={trends?.peakHours ?? []} accent="primary" />
          <HourList title="Quiet hours" icon={Clock} rows={trends?.quietHours ?? []} accent="muted" />
        </div>
      )}
    </>
  );
}

function HourList({
  title,
  icon: Icon,
  rows,
  accent,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  rows: { hour: string; value: number }[];
  accent: "primary" | "muted";
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className={accent === "primary" ? "h-4 w-4 text-primary" : "h-4 w-4 text-muted-foreground"} />
        {title}
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No data.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {rows.slice(0, 8).map((r, i) => (
            <li
              key={`${r.hour}-${i}`}
              className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-xs"
            >
              <span className="font-medium text-foreground">{r.hour}</span>
              <span className="tabular-nums text-muted-foreground">{fmtNumber(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Archive health (overview + inspect)
 * ------------------------------------------------------------------ */

export function ArchiveSection({
  overview,
  inspect,
  flags,
}: {
  overview?: AnalyticsOverview;
  inspect?: AnalyticsInspect;
  flags: AsyncFlags;
}) {
  const archived = overview?.archivedCount ?? inspect?.archiveHealth.archived ?? 0;
  const pending = overview?.pendingCount ?? inspect?.archiveHealth.pending ?? 0;
  const pie = [
    { name: "Archived", value: archived },
    { name: "Pending", value: pending },
  ].filter((d) => d.value > 0);

  const loading = flags.isLoading && !overview && !inspect;

  return (
    <>
      <SectionHeader title="Archive" subtitle="Queue &amp; storage health" icon={Archive} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <ChartCard
          title="Archive status"
          loading={loading}
          empty={!loading && pie.length === 0}
          emptyLabel="Nothing archived yet."
        >
          <PieBreakdown data={pie} />
        </ChartCard>

        <div className="lg:col-span-2">
          <DashboardGrid cols={3}>
            <MetricCard label="Archived" icon={Archive} value={fmtNumber(archived)} loading={loading} />
            <MetricCard
              label="Pending"
              icon={Clock}
              value={fmtNumber(pending)}
              accent={(overview?.largePendingCount ?? 0) > 0 ? "warning" : "default"}
              loading={loading}
            />
            <MetricCard
              label="Large pending"
              icon={AlertTriangle}
              value={fmtNumber(overview?.largePendingCount ?? inspect?.archiveHealth.largePending)}
              accent={(overview?.largePendingCount ?? 0) > 0 ? "error" : "default"}
              loading={loading}
            />
            <MetricCard
              label="Archived size"
              icon={HardDrive}
              value={fmtBytes(overview?.archivedSizeBytes ?? inspect?.archiveHealth.totalArchivedBytes)}
              loading={loading}
            />
            <MetricCard
              label="Avg exec size"
              icon={Layers}
              value={fmtBytes(inspect?.archiveHealth.avgExecutionBytes)}
              loading={loading}
            />
            <MetricCard
              label="Largest exec"
              icon={HardDrive}
              value={fmtBytes(
                overview?.largestExecutionBytes ?? inspect?.archiveHealth.largestExecutionBytes,
              )}
              loading={loading}
            />
          </DashboardGrid>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Workflows (inspect) — interactive table + drawer
 * ------------------------------------------------------------------ */

export function WorkflowSection({
  inspect,
  days,
  flags,
}: {
  inspect?: AnalyticsInspect;
  days: number;
  flags: AsyncFlags;
}) {
  const rows = inspect?.topWorkflows ?? [];
  const loading = flags.isLoading && !inspect;

  return (
    <>
      <SectionHeader title="Workflows" subtitle="Click a row for detail" icon={GitBranch} />
      {loading ? (
        <ChartCard title="Workflows" loading>
          <div />
        </ChartCard>
      ) : flags.isError && !inspect ? (
        <ChartCard title="Workflows" error onRetry={flags.onRetry}>
          <div />
        </ChartCard>
      ) : rows.length === 0 ? (
        <ChartCard title="Workflows" empty emptyLabel="No workflow activity in this period.">
          <div />
        </ChartCard>
      ) : (
        <AnalyticsTable rows={rows} days={days} title="Top workflows" />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Storage (overview.largestTables)
 * ------------------------------------------------------------------ */

export function StorageSection({
  overview,
  inspect,
  flags,
}: {
  overview?: AnalyticsOverview;
  inspect?: AnalyticsInspect;
  flags: AsyncFlags;
}) {
  const overviewTables = overview?.largestTables ?? [];
  const tables = overviewTables.length > 0 ? overviewTables : inspect?.storageTables ?? [];
  const bars = tables
    .filter((t) => t.bytes !== undefined)
    .map((t) => ({ label: t.name, value: t.bytes ?? 0 }));
  const loading = flags.isLoading && !overview && !inspect;

  return (
    <>
      <SectionHeader title="Storage" subtitle="Largest PostgreSQL tables" icon={HardDrive} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <ChartCard
          title="Table sizes"
          className="lg:col-span-2"
          loading={loading}
          error={flags.isError && !overview && !inspect ? true : null}
          onRetry={flags.onRetry}
          empty={!loading && bars.length === 0}
          emptyLabel="No table size data."
        >
          <HorizontalBars data={bars} valueFormatter={(v) => fmtBytes(typeof v === "number" ? v : Number(v))} />
        </ChartCard>

        <div className="rounded-lg border border-border bg-card p-4">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Rows per table
          </h4>
          {tables.length === 0 ? (
            <p className="text-xs text-muted-foreground">No data.</p>
          ) : (
            <ul className="space-y-1.5">
              {tables.slice(0, 8).map((t) => (
                <li key={t.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-foreground">{t.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {t.rows !== undefined ? fmtNumber(t.rows) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
