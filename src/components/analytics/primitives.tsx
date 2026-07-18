// Reusable presentation primitives for the Analytics Dashboard.
//
// These are intentionally dumb/pure: they take already-normalized data and
// render it in the existing dark n8n design language (same tokens the archive
// pages use). No data fetching happens here.

import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ *
 * Layout
 * ------------------------------------------------------------------ */

/** Responsive auto-fitting grid used for KPI / metric rows. */
export function DashboardGrid({
  children,
  className,
  cols = 4,
}: {
  children: React.ReactNode;
  className?: string;
  /** Max columns at the largest breakpoint (2, 3, or 4). */
  cols?: 2 | 3 | 4;
}) {
  const colCls =
    cols === 2
      ? "sm:grid-cols-2"
      : cols === 3
        ? "sm:grid-cols-2 lg:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";
  return <div className={cn("grid grid-cols-1 gap-3", colCls, className)}>{children}</div>;
}

export function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  right,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-3 mt-6 flex items-end justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card">
            <Icon className="h-4 w-4 text-primary" />
          </div>
        )}
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Trend indicator
 * ------------------------------------------------------------------ */

export function TrendPill({
  changePct,
  invert = false,
}: {
  /** Percentage change vs previous period; undefined -> nothing rendered. */
  changePct?: number;
  /** When true, a decrease is "good" (e.g. failures, runtime, storage). */
  invert?: boolean;
}) {
  if (changePct === undefined || !Number.isFinite(changePct)) return null;
  const flat = Math.abs(changePct) < 0.05;
  const up = changePct > 0;
  const good = flat ? false : invert ? !up : up;
  const bad = flat ? false : invert ? up : !up;

  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        good && "bg-success/15 text-success",
        bad && "bg-error/15 text-error",
        flat && "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="h-3 w-3" />
      {flat ? "0%" : `${up ? "+" : ""}${changePct.toFixed(1)}%`}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * Metric card
 * ------------------------------------------------------------------ */

export type MetricAccent = "default" | "primary" | "success" | "warning" | "error";

const ACCENT_TEXT: Record<MetricAccent, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  changePct,
  invertDelta = false,
  accent = "default",
  loading = false,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  changePct?: number;
  invertDelta?: boolean;
  accent?: MetricAccent;
  loading?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-2 rounded-lg p-4 shadow-none">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <div className="flex items-end gap-2">
          <span className={cn("text-2xl font-semibold leading-none tabular-nums", ACCENT_TEXT[accent])}>
            {value}
          </span>
          <TrendPill changePct={changePct} invert={invertDelta} />
        </div>
      )}
      {hint && !loading && <span className="text-xs text-muted-foreground">{hint}</span>}
    </Card>
  );
}

/* ------------------------------------------------------------------ *
 * Chart card (frame + async states)
 * ------------------------------------------------------------------ */

export function ChartCard({
  title,
  subtitle,
  right,
  children,
  loading = false,
  error = null,
  empty = false,
  emptyLabel = "No data for this period.",
  onRetry,
  className,
  bodyClassName,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  loading?: boolean;
  error?: unknown;
  empty?: boolean;
  emptyLabel?: string;
  onRetry?: () => void;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={cn("flex flex-col rounded-lg shadow-none", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {right}
      </div>
      <div className={cn("min-h-[220px] flex-1 p-4", bodyClassName)}>
        {loading ? (
          <Skeleton className="h-[200px] w-full" />
        ) : error ? (
          <InlineError onRetry={onRetry} />
        ) : empty ? (
          <div className="flex h-[200px] items-center justify-center text-xs text-muted-foreground">
            {emptyLabel}
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ *
 * Async state helpers
 * ------------------------------------------------------------------ */

export function InlineError({
  onRetry,
  message = "Couldn't load this section.",
}: {
  onRetry?: () => void;
  message?: string;
}) {
  return (
    <div className="flex h-[200px] flex-col items-center justify-center gap-2 text-center">
      <p className="text-xs text-muted-foreground">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <RefreshCw className="h-3 w-3" /> Retry
        </button>
      )}
    </div>
  );
}

export function LoadingCard({ className }: { className?: string }) {
  return (
    <Card className={cn("rounded-lg p-4 shadow-none", className)}>
      <Skeleton className="mb-3 h-3 w-20" />
      <Skeleton className="h-8 w-24" />
    </Card>
  );
}

export function RefreshButton({
  onClick,
  refreshing = false,
  className,
}: {
  onClick: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      title="Refresh"
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
    </button>
  );
}
