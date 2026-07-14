import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import {
  getWorkflows,
  fmtNumber,
  fmtPercent,
  fmtDuration,
  fmtTime,
  type WorkflowRow,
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
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/archive/workflows")({
  component: WorkflowsPage,
});

type SortKey = "name" | "count" | "successRate" | "avgDuration" | "lastExecution";

function sortVal(w: WorkflowRow, k: SortKey): number | string {
  switch (k) {
    case "name":
      return w.name.toLowerCase();
    case "count":
      return w.count;
    case "successRate":
      return w.successRate;
    case "avgDuration":
      return w.avgDuration;
    case "lastExecution":
      return w.lastExecution ? new Date(w.lastExecution).getTime() : 0;
  }
}

function WorkflowsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortKey, setSortKey] = useState<SortKey>("count");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, pageSize, sortKey, sortDir]);

  const q = useQuery({
    queryKey: ["archive", "dashboard", "workflows"],
    queryFn: () => getWorkflows({ pageSize: 200 }),
    staleTime: 60_000,
  });

  const sorted = useMemo(() => {
    let list = q.data?.rows ?? [];
    const s = debounced.toLowerCase();
    if (s) list = list.filter((w) => w.name.toLowerCase().includes(s) || w.id.toLowerCase().includes(s));
    list = [...list].sort((a, b) => {
      const va = sortVal(a, sortKey);
      const vb = sortVal(b, sortKey);
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [q.data, debounced, sortKey, sortDir]);

  const start = (page - 1) * pageSize;
  const rows = sorted.slice(start, start + pageSize);
  const hasNext = start + pageSize < sorted.length;

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setSortDir("desc");
    }
  };

  const SortHead = ({ k, label }: { k: SortKey; label: string }) => (
    <TableHead>
      <button
        onClick={() => toggleSort(k)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", sortKey === k && "text-foreground")}
      >
        {label} <ArrowUpDown className="h-3 w-3" />
      </button>
    </TableHead>
  );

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
        placeholder="Search workflows…"
      />
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {q.isLoading ? (
          <TableSkeleton cols={6} />
        ) : q.isError ? (
          <ErrorState message="Failed to load workflows." onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState message="No workflows found." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead k="name" label="Workflow Name" />
                <SortHead k="count" label="Executions" />
                <SortHead k="successRate" label="Success Rate" />
                <SortHead k="avgDuration" label="Avg Duration" />
                <SortHead k="lastExecution" label="Last Execution" />
                <TableHead>Archive Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((w) => (
                <TableRow
                  key={w.id || w.name}
                  className="cursor-pointer"
                  onClick={() =>
                    navigate({ to: "/archive/workflow/$workflowId", params: { workflowId: w.id } })
                  }
                >
                  <TableCell className="font-medium text-foreground">{w.name}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtNumber(w.count)}</TableCell>
                  <TableCell className={cn(w.successRate >= 90 ? "text-success" : w.successRate < 50 ? "text-error" : "text-warning")}>
                    {fmtPercent(w.successRate)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{fmtDuration(w.avgDuration)}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtTime(w.lastExecution)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {w.archiveStatus ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{w.archiveStatus}</span>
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
