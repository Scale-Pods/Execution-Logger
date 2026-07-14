import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  getDashboardStats,
  getExecutionListPage,
  fmtNumber,
  fmtDuration,
  fmtPercent,
  fmtTime,
  type ExecRow,
} from "@/lib/archive-api";
import { StatCard } from "@/components/archive/StatCard";
import { StatusBadge } from "@/components/archive/StatusBadge";
import { CardsSkeleton, TableSkeleton, ErrorState, EmptyState } from "@/components/archive/states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/archive/")({
  component: OverviewPage,
});

function OverviewPage() {
  const statsQ = useQuery({
    queryKey: ["archive", "dashboard", "stats"],
    queryFn: () => getDashboardStats(),
    staleTime: 60_000,
  });
  const recentQ = useQuery({
    queryKey: ["archive", "overview", "recent"],
    queryFn: () => getExecutionListPage({ pageSize: 10 }),
    staleTime: 60_000,
  });

  const stats = statsQ.data;
  const recent = recentQ.data ?? [];

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Overview</h2>
        {statsQ.isLoading ? (
          <CardsSkeleton count={6} />
        ) : statsQ.isError || !stats ? (
          <ErrorState message="Failed to load dashboard stats." onRetry={() => statsQ.refetch()} />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label="Total Executions" value={fmtNumber(stats.total)} />
            <StatCard label="Archived" value={fmtNumber(stats.archived)} />
            <StatCard label="Pending" value={fmtNumber(stats.pending)} accent="warning" />
            <StatCard label="Failures" value={fmtNumber(stats.failures)} accent="error" />
            <StatCard label="Failure Rate" value={fmtPercent(stats.failureRate)} accent="error" />
            <StatCard label="Average Duration" value={fmtDuration(stats.averageDuration)} />
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Recent executions</h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {recentQ.isLoading ? (
            <TableSkeleton cols={5} />
          ) : recentQ.isError ? (
            <ErrorState message="Failed to load recent executions." onRetry={() => recentQ.refetch()} />
          ) : (
            <RecentTable rows={recent} />
          )}
        </div>
      </section>
    </div>
  );
}

function RecentTable({ rows }: { rows: ExecRow[] }) {
  const navigate = useNavigate();
  if (rows.length === 0) return <EmptyState message="No recent executions." />;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Workflow</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Started</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Execution ID</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow
            key={`${r.id}-${i}`}
            className="cursor-pointer"
            onClick={() =>
              navigate({ to: "/archive/execution/$executionId", params: { executionId: r.id } })
            }
          >
            <TableCell className="font-medium text-foreground">{r.workflowName}</TableCell>
            <TableCell><StatusBadge status={r.status} /></TableCell>
            <TableCell className="text-muted-foreground">{fmtTime(r.startedAt)}</TableCell>
            <TableCell className="text-muted-foreground">{fmtDuration(r.durationMs)}</TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">#{r.id}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
