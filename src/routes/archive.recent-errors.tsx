import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  getRecentErrors,
  fmtTime,
  fmtDuration,
} from "@/lib/archive-api";
import { Toolbar } from "@/components/archive/Toolbar";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/archive/states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/archive/recent-errors")({
  component: RecentErrorsPage,
});

function RecentErrorsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, pageSize]);

  const q = useQuery({
    queryKey: ["archive", "dashboard", "recent-errors"],
    queryFn: () => getRecentErrors({ pageSize: 100 }),
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    const rows = q.data?.rows ?? [];
    const s = debounced.toLowerCase();
    if (!s) return rows;
    return rows.filter(
      (r) =>
        r.id.toLowerCase().includes(s) ||
        r.workflowName.toLowerCase().includes(s) ||
        (r.errorMessage ?? "").toLowerCase().includes(s),
    );
  }, [q.data, debounced]);

  const start = (page - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  const hasNext = start + pageSize < filtered.length;

  return (
    <div>
      <Toolbar
        search={search}
        onSearch={setSearch}
        onRefresh={() => q.refetch()}
        refreshing={q.isFetching}
        page={page}
        onPage={setPage}
        hasNext={hasNext}
        pageSize={pageSize}
        onPageSize={setPageSize}
        placeholder="Search errors…"
      />
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {q.isLoading ? (
          <TableSkeleton cols={6} />
        ) : q.isError ? (
          <ErrorState message="Failed to load recent errors." onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState message="No recent errors." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workflow</TableHead>
                <TableHead>Execution ID</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Error Message</TableHead>
                <TableHead>Archive Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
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
                  <TableCell className="font-medium text-foreground">{r.workflowName}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">#{r.id}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtTime(r.startedAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDuration(r.durationMs)}</TableCell>
                  <TableCell className="max-w-[420px] truncate text-error" title={r.errorMessage}>
                    {r.errorMessage ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.archiveStatus ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{r.archiveStatus}</span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
