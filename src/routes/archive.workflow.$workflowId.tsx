import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import {
  getWorkflowDetail,
  fmtNumber,
  fmtPercent,
  fmtDuration,
  fmtTime,
} from "@/lib/archive-api";
import { StatCard } from "@/components/archive/StatCard";
import { StatusBadge } from "@/components/archive/StatusBadge";
import { ErrorState, EmptyState } from "@/components/archive/states";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/archive/workflow/$workflowId")({
  component: WorkflowDetailPage,
});

function WorkflowDetailPage() {
  const { workflowId } = useParams({ from: "/archive/workflow/$workflowId" });
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["archive", "dashboard", "workflow", workflowId],
    queryFn: () => getWorkflowDetail(workflowId),
    staleTime: 60_000,
  });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState message="Failed to load workflow." onRetry={() => q.refetch()} />
      </div>
    );
  }

  const agg = q.data?.workflow;
  const name = agg?.name ?? "Workflow";
  const recent = q.data?.recentExecutions ?? [];

  const cards = [
    { label: "Executions", value: fmtNumber(agg?.count ?? 0) },
    { label: "Success Rate", value: fmtPercent(agg?.successRate ?? 0), accent: "success" as const },
    { label: "Failure Rate", value: fmtPercent(agg?.failureRate ?? 0), accent: "error" as const },
    { label: "Avg Duration", value: fmtDuration(agg?.avgDuration ?? 0) },
  ];

  return (
    <div className="space-y-5">
      <BackLink />
      <div className="rounded-lg border border-border bg-card px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">{name}</h2>
        <p className="mt-0.5 font-mono text-xs text-muted-foreground">{workflowId}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <StatCard key={c.label} label={c.label} value={c.value} accent={c.accent} />
        ))}
      </div>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-foreground">Recent executions</h3>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {recent.length === 0 ? (
            <EmptyState message="No recent executions for this workflow." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Execution ID</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((r, i) => (
                  <TableRow
                    key={`${r.id}-${i}`}
                    className="cursor-pointer"
                    onClick={() =>
                      navigate({
                        to: "/archive/execution/$executionId",
                        params: { executionId: r.id },
                      })
                    }
                  >
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-muted-foreground">{fmtTime(r.startedAt)}</TableCell>
                    <TableCell className="text-muted-foreground">{fmtDuration(r.durationMs)}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">#{r.id}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/archive/workflows"
      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" /> Back to workflows
    </Link>
  );
}
