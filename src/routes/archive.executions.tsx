import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  getExecutionsDataset,
  filterExecRows,
  fmtTime,
  fmtDuration,
  statusKind,
  type ExecRow,
} from "@/lib/archive-api";
import { Toolbar } from "@/components/archive/Toolbar";
import { FilterBar, EMPTY_FILTERS, type FilterValues } from "@/components/archive/FilterBar";
import { StatusBadge } from "@/components/archive/StatusBadge";
import { TableSkeleton, ErrorState, EmptyState } from "@/components/archive/states";
import { HardDrive, Clock, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/archive/executions")({
  component: ExecutionsPage,
});

type SortField = "startedAt" | "durationMs" | "workflowName" | "status";
type SortDir = "asc" | "desc";

function sortRows(rows: ExecRow[], field: SortField, dir: SortDir): ExecRow[] {
  return [...rows].sort((a, b) => {
    let cmp = 0;
    if (field === "startedAt") {
      const ta = new Date(a.startedAt ?? a.createdAt ?? 0).getTime();
      const tb = new Date(b.startedAt ?? b.createdAt ?? 0).getTime();
      cmp = ta - tb;
    } else if (field === "durationMs") {
      cmp = (a.durationMs ?? -1) - (b.durationMs ?? -1);
    } else if (field === "workflowName") {
      cmp = a.workflowName.localeCompare(b.workflowName);
    } else if (field === "status") {
      cmp = (a.status ?? "").localeCompare(b.status ?? "");
    }
    return dir === "asc" ? cmp : -cmp;
  });
}

function ArchiveBadge({ status }: { status?: string }) {
  const s = String(status ?? "").toLowerCase();
  if (s === "archived") {
    return (
      <span
        className="flex items-center gap-1 text-[11px] font-medium text-success"
        title="JSON archived to Google Drive"
      >
        <HardDrive className="h-3.5 w-3.5 shrink-0" />
        Archived
      </span>
    );
  }
  if (s === "pending") {
    return (
      <span
        className="flex items-center gap-1 text-[11px] font-medium text-warning"
        title="Not yet archived to Google Drive"
      >
        <Clock className="h-3.5 w-3.5 shrink-0" />
        Pending
      </span>
    );
  }
  return <span className="text-xs text-muted-foreground">—</span>;
}

function SortHead({
  label,
  field,
  sort,
  onSort,
  className,
}: {
  label: string;
  field: SortField;
  sort: { field: SortField; dir: SortDir };
  onSort: (f: SortField) => void;
  className?: string;
}) {
  const active = sort.field === field;
  return (
    <TableHead
      className={cn("cursor-pointer select-none hover:text-foreground", className)}
      onClick={() => onSort(field)}
    >
      <div className="flex items-center gap-1">
        {label}
        {active ? (
          sort.dir === "asc" ? (
            <ChevronUp className="h-3 w-3 text-primary" />
          ) : (
            <ChevronDown className="h-3 w-3 text-primary" />
          )
        ) : (
          <ChevronsUpDown className="h-3 w-3 opacity-30" />
        )}
      </div>
    </TableHead>
  );
}

function ExecutionsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filters, setFilters] = useState<FilterValues>(EMPTY_FILTERS);
  const [sort, setSort] = useState<{ field: SortField; dir: SortDir }>({
    field: "startedAt",
    dir: "desc",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, pageSize, filters, sort]);

  const q = useQuery({
    queryKey: ["archive", "dataset"],
    queryFn: () => getExecutionsDataset(),
    staleTime: 60_000,
  });

  // Unique workflow names for the filter dropdown
  const workflowNames = useMemo(() => {
    const names = new Set<string>();
    for (const r of q.data ?? []) names.add(r.workflowName);
    return Array.from(names).sort();
  }, [q.data]);

  const filtered = useMemo(() => {
    const rows = sortRows(q.data ?? [], sort.field, sort.dir);
    return filterExecRows(rows, { search: debounced, ...filters });
  }, [q.data, debounced, filters, sort]);

  const start = (page - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  const hasNext = start + pageSize < filtered.length;

  function toggleSort(field: SortField) {
    setSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "desc" },
    );
  }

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
        placeholder="Search by workflow or execution ID…"
      />
      <FilterBar value={filters} onChange={setFilters} workflows={workflowNames} />
      {!q.isLoading && !q.isError && (
        <p className="mb-2 px-1 text-xs text-muted-foreground">
          {filtered.length.toLocaleString()} execution{filtered.length === 1 ? "" : "s"}
        </p>
      )}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {q.isLoading ? (
          <TableSkeleton cols={7} />
        ) : q.isError ? (
          <ErrorState message="Failed to load executions." onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState message="No executions match your filters." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead label="Status" field="status" sort={sort} onSort={toggleSort} className="w-[180px]" />
                <SortHead label="Workflow" field="workflowName" sort={sort} onSort={toggleSort} />
                <TableHead>Mode</TableHead>
                <SortHead label="Started" field="startedAt" sort={sort} onSort={toggleSort} />
                <SortHead label="Duration" field="durationMs" sort={sort} onSort={toggleSort} />
                <TableHead>Archive</TableHead>
                <TableHead>ID</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => {
                const isError = statusKind(r.status) === "error" || r.hasError;
                return (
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
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <StatusBadge status={r.status} />
                        {isError && r.errorMessage && (
                          <span
                            className="max-w-[200px] truncate text-[11px] text-error/80"
                            title={r.errorMessage}
                          >
                            {r.errorMessage}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{r.workflowName}</TableCell>
                    <TableCell className="text-muted-foreground">{r.mode ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{fmtTime(r.startedAt)}</TableCell>
                    <TableCell className="text-muted-foreground">{fmtDuration(r.durationMs)}</TableCell>
                    <TableCell>
                      <ArchiveBadge status={r.archiveStatus} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">#{r.id}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
