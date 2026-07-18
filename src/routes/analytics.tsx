import * as React from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ArchiveShell } from "@/components/archive/ArchiveShell";
import { checkUnlocked } from "@/lib/gate.functions";
import {
  useAnalyticsOverview,
  useAnalyticsTrends,
  useAnalyticsInspect,
} from "@/hooks/useAnalytics";
import type { AnalyticsParams } from "@/lib/analytics";
import {
  AnalyticsFilterBar,
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilters,
} from "@/components/analytics/AnalyticsFilterBar";
import {
  HeroSection,
  KpiSection,
  TrafficSection,
  ArchiveSection,
  WorkflowSection,
  StorageSection,
  type AsyncFlags,
} from "@/components/analytics/sections";

export const Route = createFileRoute("/analytics")({
  beforeLoad: async () => {
    const { unlocked } = await checkUnlocked();
    if (!unlocked) throw redirect({ to: "/unlock" });
  },
  head: () => ({
    meta: [
      { title: "Analytics — n8n Visualizer" },
      {
        name: "description",
        content: "n8n execution and archive analytics: traffic, performance, and storage.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const [filters, setFilters] = React.useState<AnalyticsFilters>(DEFAULT_ANALYTICS_FILTERS);
  const [autoRefresh, setAutoRefresh] = React.useState(false);
  const [lastRefreshed, setLastRefreshed] = React.useState<Date | null>(null);

  const params: AnalyticsParams = {
    days: filters.days,
    limit: filters.limit,
    sort: filters.sort,
    compare: true,
  };

  const overviewQ = useAnalyticsOverview(params, { autoRefresh });
  const trendsQ = useAnalyticsTrends(params, { autoRefresh });
  const inspectQ = useAnalyticsInspect(params, { autoRefresh });

  // Track the most recent successful fetch across all three sections.
  const latestUpdate = Math.max(
    overviewQ.dataUpdatedAt,
    trendsQ.dataUpdatedAt,
    inspectQ.dataUpdatedAt,
  );
  React.useEffect(() => {
    if (latestUpdate > 0) setLastRefreshed(new Date(latestUpdate));
  }, [latestUpdate]);

  const refreshing =
    overviewQ.isFetching || trendsQ.isFetching || inspectQ.isFetching;

  const refreshAll = () => {
    void overviewQ.refetch();
    void trendsQ.refetch();
    void inspectQ.refetch();
  };

  const overviewFlags: AsyncFlags = {
    isLoading: overviewQ.isLoading,
    isError: overviewQ.isError,
    onRetry: () => void overviewQ.refetch(),
  };
  const trendsFlags: AsyncFlags = {
    isLoading: trendsQ.isLoading,
    isError: trendsQ.isError,
    onRetry: () => void trendsQ.refetch(),
  };
  const inspectFlags: AsyncFlags = {
    isLoading: inspectQ.isLoading,
    isError: inspectQ.isError,
    onRetry: () => void inspectQ.refetch(),
  };

  const generatedAt =
    overviewQ.data?.generatedAt ?? trendsQ.data?.generatedAt ?? inspectQ.data?.generatedAt;

  return (
    <ArchiveShell>
      <div className="mx-auto max-w-[1400px]">
        <AnalyticsFilterBar
        value={filters}
        onChange={setFilters}
        onRefresh={refreshAll}
        refreshing={refreshing}
        autoRefresh={autoRefresh}
        onAutoRefreshChange={setAutoRefresh}
      />

      <div className="space-y-1">
        <HeroSection days={filters.days} generatedAt={generatedAt} lastRefreshed={lastRefreshed} />

        <KpiSection overview={overviewQ.data} flags={overviewFlags} />

        <TrafficSection trends={trendsQ.data} flags={trendsFlags} />

        <ArchiveSection
          overview={overviewQ.data}
          inspect={inspectQ.data}
          flags={inspectFlags}
        />

        <WorkflowSection inspect={inspectQ.data} days={filters.days} flags={inspectFlags} />

        <StorageSection overview={overviewQ.data} inspect={inspectQ.data} flags={overviewFlags} />
      </div>
      </div>
    </ArchiveShell>
  );
}
