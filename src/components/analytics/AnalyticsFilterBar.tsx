// Top toolbar for the Analytics Dashboard: period / limit / sort selectors,
// a manual refresh button and an auto-refresh (60s) toggle.
//
// Styled with native <select> to match the existing archive FilterBar, so it
// inherits the same dark look without pulling in portal-based menus.

import { RefreshCw } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  DEFAULT_DAYS,
  DEFAULT_LIMIT,
  DEFAULT_SORT,
  type AnalyticsSort,
} from "@/lib/analytics";

export interface AnalyticsFilters {
  days: number;
  limit: number;
  sort: AnalyticsSort;
}

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilters = {
  days: DEFAULT_DAYS,
  limit: DEFAULT_LIMIT,
  sort: DEFAULT_SORT,
};

const PERIOD_OPTIONS = [
  { value: 7, label: "Last 7 days" },
  { value: 14, label: "Last 14 days" },
  { value: 30, label: "Last 30 days" },
  { value: 60, label: "Last 60 days" },
  { value: 90, label: "Last 90 days" },
];

const LIMIT_OPTIONS = [10, 20, 50, 100];

const SORT_OPTIONS: { value: AnalyticsSort; label: string }[] = [
  { value: "executions_desc", label: "Most executions" },
  { value: "executions_asc", label: "Fewest executions" },
  { value: "size_desc", label: "Largest size" },
  { value: "size_asc", label: "Smallest size" },
];

const selectCls =
  "h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-ring";

export function AnalyticsFilterBar({
  value,
  onChange,
  onRefresh,
  refreshing = false,
  autoRefresh,
  onAutoRefreshChange,
}: {
  value: AnalyticsFilters;
  onChange: (v: AnalyticsFilters) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  autoRefresh: boolean;
  onAutoRefreshChange: (on: boolean) => void;
}) {
  const set = (patch: Partial<AnalyticsFilters>) => onChange({ ...value, ...patch });

  return (
    <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 px-3 py-2 backdrop-blur">
      <select
        value={value.days}
        onChange={(e) => set({ days: Number(e.target.value) })}
        className={selectCls}
        aria-label="Look-back period"
      >
        {PERIOD_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <select
        value={value.sort}
        onChange={(e) => set({ sort: e.target.value as AnalyticsSort })}
        className={selectCls}
        aria-label="Sort order"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <select
        value={value.limit}
        onChange={(e) => set({ limit: Number(e.target.value) })}
        className={selectCls}
        aria-label="Row limit"
      >
        {LIMIT_OPTIONS.map((n) => (
          <option key={n} value={n}>
            Top {n}
          </option>
        ))}
      </select>

      <div className="ml-auto flex items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <Switch checked={autoRefresh} onCheckedChange={onAutoRefreshChange} />
          Auto-refresh
        </label>
        <button
          onClick={onRefresh}
          title="Refresh now"
          className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          Refresh
        </button>
      </div>
    </div>
  );
}
