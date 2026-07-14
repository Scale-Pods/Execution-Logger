import { Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Toolbar({
  search,
  onSearch,
  onRefresh,
  refreshing,
  page,
  onPage,
  hasNext,
  pageSize,
  onPageSize,
  placeholder = "Search…",
  right,
}: {
  search: string;
  onSearch: (v: string) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  page: number;
  onPage: (p: number) => void;
  hasNext: boolean;
  pageSize?: number;
  onPageSize?: (n: number) => void;
  placeholder?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 px-3 py-2 backdrop-blur">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-2 text-xs text-foreground outline-none focus:border-ring"
        />
      </div>
      {right}
      <button
        onClick={onRefresh}
        title="Refresh"
        className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
      </button>
      {onPageSize && (
        <select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none"
        >
          {[20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n}/page
            </option>
          ))}
        </select>
      )}
      <div className="flex items-center gap-1">
        <span className="px-1 text-xs text-muted-foreground">Page {page}</span>
        <button
          onClick={() => onPage(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="flex h-8 items-center gap-0.5 rounded-md border border-border px-2 text-xs disabled:opacity-40 hover:bg-accent"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <button
          onClick={() => onPage(page + 1)}
          disabled={!hasNext}
          className="flex h-8 items-center gap-0.5 rounded-md border border-border px-2 text-xs disabled:opacity-40 hover:bg-accent"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
