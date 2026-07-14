import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, XCircle, Clock, RefreshCw, HardDrive } from "lucide-react";
import {
  getExecutionDetail,
  extractExecutionDetail,
  getExecutionsDataset,
  fmtTime,
  fmtDuration,
  statusKind,
  type ExecRow,
} from "@/lib/archive-api";
import { StatusBadge } from "@/components/archive/StatusBadge";
import { ErrorState, EmptyState } from "@/components/archive/states";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JsonExplorer } from "@/components/n8n/JsonExplorer";
import { ExecutionGraphView } from "@/components/n8n/ExecutionGraphView";
import { NodeDetailModal } from "@/components/n8n/NodeDetailModal";
import { cn } from "@/lib/utils";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";

export const Route = createFileRoute("/archive/execution/$executionId")({
  component: ExecutionDetailPage,
});

function ExecutionDetailPage() {
  const { executionId } = useParams({ from: "/archive/execution/$executionId" });
  const [openNode, setOpenNode] = useState<N8nNode | null>(null);
  const q = useQuery({
    queryKey: ["archive", "execution", executionId],
    queryFn: () => getExecutionDetail(executionId),
  });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (q.isError) {
    const status = (q.error as { status?: number })?.status;
    const msg =
      status === 404
        ? "Execution not found"
        : status === 409
          ? "Execution has not been archived yet"
          : "Unable to load execution";
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState message={msg} onRetry={() => q.refetch()} />
      </div>
    );
  }

  // The detail webhook replies HTTP 200 with { success: false, error } when the
  // execution's JSON has not been archived yet (or the id is unknown).
  const body = q.data as { success?: boolean; error?: string } | null;
  if (!body || body.success === false) {
    return (
      <div className="space-y-4">
        <BackLink />
        <EmptyState
          message={body?.error ?? "This execution has not been archived yet, so its details are unavailable."}
        />
      </div>
    );
  }

  const detail = extractExecutionDetail(q.data);
  const row = detail.row;
  const exec = detail.execution;

  const meta: [string, React.ReactNode][] = [
    ["Execution ID", `#${row.id}`],
    ["Workflow Name", row.workflowName],
    ["Workflow ID", row.workflowId ?? "—"],
    ["Status", <StatusBadge status={row.status} />],
    ["Mode", row.mode ?? "—"],
    ["Version", row.version ?? "—"],
    ["Started", fmtTime(row.startedAt)],
    ["Stopped", fmtTime(row.stoppedAt)],
    ["Duration", fmtDuration(row.durationMs)],
    ["Archive Status", row.archiveStatus ?? "—"],
    ["Error", row.errorMessage ?? "—"],
  ];

  return (
    <div className="flex h-[calc(100vh-0px)] overflow-hidden -m-6">
      {/* Left sidebar — execution history for this workflow */}
      <ExecutionSidebar
        workflowName={row.workflowName}
        workflowId={row.workflowId}
        currentId={executionId}
      />

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Breadcrumb header */}
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-3">
          <Link
            to="/archive/executions"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Executions
          </Link>
          <span className="text-xs text-muted-foreground">/</span>
          <span className="text-xs font-medium text-foreground">{row.workflowName}</span>
          <span className="font-mono text-xs text-muted-foreground">#{row.id}</span>
          <StatusBadge status={row.status} />
          {row.archiveStatus && (
            <ArchiveStatusChip status={row.archiveStatus} />
          )}
          <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
            <span>{fmtTime(row.startedAt)}</span>
            <span>{fmtDuration(row.durationMs)}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
          <Tabs defaultValue="graph" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="shrink-0">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="graph">Execution Graph</TabsTrigger>
              <TabsTrigger value="json">Execution JSON</TabsTrigger>
              <TabsTrigger value="raw">Raw JSON</TabsTrigger>
              <TabsTrigger value="metadata">Metadata</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-4">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border bg-card px-5 py-4 md:grid-cols-4">
                {meta.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {label}
                    </div>
                    <div className="truncate text-sm text-foreground">{value}</div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="graph" className="mt-4 min-h-0 flex-1 data-[state=active]:flex data-[state=active]:flex-col">
              <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-card">
                <ExecutionGraphView exec={exec} onNodeOpen={(node) => setOpenNode(node)} />
              </div>
            </TabsContent>

            <TabsContent value="json" className="mt-4">
              <div className="h-[70vh] overflow-hidden rounded-lg border border-border bg-card">
                <JsonExplorer exec={exec} raw={false} />
              </div>
            </TabsContent>

            <TabsContent value="raw" className="mt-4">
              <div className="h-[70vh] overflow-hidden rounded-lg border border-border bg-card">
                <JsonExplorer exec={detail.rawJson as unknown as N8nExecution} raw={true} />
              </div>
            </TabsContent>

            <TabsContent value="metadata" className="mt-4">
              <div className="h-[70vh] overflow-hidden rounded-lg border border-border bg-card">
                <JsonExplorer exec={detail.metadata as unknown as N8nExecution} raw={false} />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {openNode && (
        <NodeDetailModal exec={exec} node={openNode} onClose={() => setOpenNode(null)} />
      )}
    </div>
  );
}

function ArchiveStatusChip({ status }: { status?: string }) {
  const s = String(status ?? "").toLowerCase();
  if (s === "archived") {
    return (
      <span className="flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
        <HardDrive className="h-3 w-3" /> Archived
      </span>
    );
  }
  if (s === "pending") {
    return (
      <span className="flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-medium text-warning">
        <Clock className="h-3 w-3" /> Pending
      </span>
    );
  }
  return null;
}

function ExecutionSidebar({
  workflowName,
  workflowId,
  currentId,
}: {
  workflowName: string;
  workflowId?: string;
  currentId: string;
}) {
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["archive", "dataset"],
    queryFn: () => getExecutionsDataset(),
    staleTime: 60_000,
  });

  const rows = useMemo(() => {
    const all = q.data ?? [];
    return all
      .filter(
        (r) =>
          (workflowId && r.workflowId === workflowId) ||
          r.workflowName === workflowName,
      )
      .sort((a, b) => {
        const ta = new Date(a.startedAt ?? a.createdAt ?? 0).getTime();
        const tb = new Date(b.startedAt ?? b.createdAt ?? 0).getTime();
        return tb - ta;
      })
      .slice(0, 60);
  }, [q.data, workflowId, workflowName]);

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-sidebar">
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <span className="text-xs font-semibold text-foreground">Executions</span>
        <button
          onClick={() => q.refetch()}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Refresh"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", q.isFetching && "animate-spin")} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto n8n-scroll">
        {q.isLoading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">No executions found.</p>
        ) : (
          rows.map((r) => (
            <SidebarRow
              key={r.id}
              row={r}
              active={r.id === currentId}
              onClick={() =>
                navigate({
                  to: "/archive/execution/$executionId",
                  params: { executionId: r.id },
                })
              }
            />
          ))
        )}
      </div>
    </aside>
  );
}

function SidebarRow({
  row,
  active,
  onClick,
}: {
  row: ExecRow;
  active: boolean;
  onClick: () => void;
}) {
  const kind = statusKind(row.status);
  const StatusIcon =
    kind === "success" ? CheckCircle2 : kind === "error" ? XCircle : Clock;
  const iconColor =
    kind === "success"
      ? "text-success"
      : kind === "error"
        ? "text-error"
        : "text-muted-foreground";

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-start gap-2 border-l-2 px-3 py-2.5 text-left transition-colors hover:bg-accent/40",
        active ? "border-primary bg-accent/30" : "border-transparent",
      )}
    >
      <StatusIcon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", iconColor)} />
      <div className="min-w-0">
        <div className="truncate text-[11px] font-medium text-foreground">
          {fmtTime(row.startedAt ?? row.createdAt)}
        </div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {kind === "error" ? "Error" : kind === "success" ? "Succeeded" : "—"}{" "}
          {row.durationMs !== undefined && `in ${fmtDuration(row.durationMs)}`}
        </div>
      </div>
    </button>
  );
}
