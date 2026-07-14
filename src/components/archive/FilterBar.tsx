import { X } from "lucide-react";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "success", label: "Success" },
  { value: "error", label: "Error" },
  { value: "running", label: "Running" },
  { value: "pending", label: "Pending" },
];

const ARCHIVE_OPTIONS = [
  { value: "", label: "All archive" },
  { value: "pending", label: "Pending" },
  { value: "archived", label: "Archived" },
];

export interface FilterValues {
  status: string;
  archiveStatus: string;
  workflow: string;
  from: string;
  to: string;
}

export const EMPTY_FILTERS: FilterValues = {
  status: "",
  archiveStatus: "",
  workflow: "",
  from: "",
  to: "",
};

const selectCls =
  "h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-ring";

export function FilterBar({
  value,
  onChange,
  workflows,
}: {
  value: FilterValues;
  onChange: (v: FilterValues) => void;
  workflows?: string[];
}) {
  const set = (patch: Partial<FilterValues>) => onChange({ ...value, ...patch });
  const active =
    value.status || value.archiveStatus || value.workflow || value.from || value.to;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/60 px-3 py-2">
      {/* Workflow filter — only shown when names are available */}
      {workflows && workflows.length > 0 && (
        <select
          value={value.workflow}
          onChange={(e) => set({ workflow: e.target.value })}
          className={selectCls}
          aria-label="Filter by workflow"
        >
          <option value="">All workflows</option>
          {workflows.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      )}

      <select
        value={value.status}
        onChange={(e) => set({ status: e.target.value })}
        className={selectCls}
        aria-label="Filter by status"
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <select
        value={value.archiveStatus}
        onChange={(e) => set({ archiveStatus: e.target.value })}
        className={selectCls}
        aria-label="Filter by archive status"
      >
        {ARCHIVE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <label className="flex items-center gap-1 text-xs text-muted-foreground">
        From
        <input
          type="date"
          value={value.from}
          onChange={(e) => set({ from: e.target.value })}
          className={selectCls}
        />
      </label>
      <label className="flex items-center gap-1 text-xs text-muted-foreground">
        To
        <input
          type="date"
          value={value.to}
          onChange={(e) => set({ to: e.target.value })}
          className={selectCls}
        />
      </label>

      {active && (
        <button
          onClick={() => onChange(EMPTY_FILTERS)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-3 w-3" /> Clear
        </button>
      )}
    </div>
  );
}
