// TanStack Query hooks for the Analytics Dashboard.
//
// Each section is an independent query so one failing endpoint never takes the
// whole dashboard down. All three share the same caching policy:
//   - staleTime 60s      (matches the archive pages)
//   - retry once         (transient webhook blips shouldn't surface as errors)
//   - keepPreviousData   (params change -> no flash of empty state)
//   - optional 60s poll  (auto-refresh toggle; OFF by default)
//
// They wrap the typed fetchers in lib/analytics.ts — no fetch logic is
// duplicated here.

import { useQuery, keepPreviousData, type UseQueryResult } from "@tanstack/react-query";
import {
  fetchAnalyticsOverview,
  fetchAnalyticsTrends,
  fetchAnalyticsInspect,
  clampDays,
  DEFAULT_LIMIT,
  DEFAULT_SORT,
  type AnalyticsParams,
  type AnalyticsOverview,
  type AnalyticsTrends,
  type AnalyticsInspect,
} from "@/lib/analytics";

/** Extra per-hook options (currently just the auto-refresh toggle). */
export interface AnalyticsQueryOptions {
  /** Poll every 60s while true. Off by default. */
  autoRefresh?: boolean;
  /** Disable the query entirely (e.g. a drawer query before it opens). */
  enabled?: boolean;
}

const STALE_TIME = 60_000;
const REFRESH_INTERVAL = 60_000;

/**
 * Stable, normalized query key so React Query dedupes correctly regardless of
 * how the caller spelled the params (undefined vs default, etc.).
 */
function keyFor(section: string, params?: AnalyticsParams) {
  const p = params ?? {};
  return [
    "analytics",
    section,
    {
      days: clampDays(p.days),
      limit: p.limit ?? DEFAULT_LIMIT,
      sort: p.sort ?? DEFAULT_SORT,
      compare: p.compare ?? false,
    },
  ] as const;
}

function refetchInterval(opts?: AnalyticsQueryOptions): number | false {
  return opts?.autoRefresh ? REFRESH_INTERVAL : false;
}

export function useAnalyticsOverview(
  params?: AnalyticsParams,
  opts?: AnalyticsQueryOptions,
): UseQueryResult<AnalyticsOverview> {
  return useQuery({
    queryKey: keyFor("overview", params),
    queryFn: () => fetchAnalyticsOverview(params),
    staleTime: STALE_TIME,
    retry: 1,
    placeholderData: keepPreviousData,
    refetchInterval: refetchInterval(opts),
    enabled: opts?.enabled ?? true,
  });
}

export function useAnalyticsTrends(
  params?: AnalyticsParams,
  opts?: AnalyticsQueryOptions,
): UseQueryResult<AnalyticsTrends> {
  return useQuery({
    queryKey: keyFor("trends", params),
    queryFn: () => fetchAnalyticsTrends(params),
    staleTime: STALE_TIME,
    retry: 1,
    placeholderData: keepPreviousData,
    refetchInterval: refetchInterval(opts),
    enabled: opts?.enabled ?? true,
  });
}

export function useAnalyticsInspect(
  params?: AnalyticsParams,
  opts?: AnalyticsQueryOptions,
): UseQueryResult<AnalyticsInspect> {
  return useQuery({
    queryKey: keyFor("inspect", params),
    queryFn: () => fetchAnalyticsInspect(params),
    staleTime: STALE_TIME,
    retry: 1,
    placeholderData: keepPreviousData,
    refetchInterval: refetchInterval(opts),
    enabled: opts?.enabled ?? true,
  });
}
