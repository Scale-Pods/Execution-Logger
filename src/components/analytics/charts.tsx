// Recharts wrappers for the Analytics Dashboard, pre-styled for the dark n8n
// theme. Each takes already-normalized `Bucket[]` (or simple row shapes) so the
// chart components stay free of any parsing/fetch concerns.
//
// Colors are driven by the design tokens in styles.css (--chart-1..5, --primary,
// --success, --error) so the charts track the theme automatically.

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { Bucket } from "@/lib/analytics";
import { fmtNumber } from "@/lib/archive-api";

/* Shared visual constants ------------------------------------------------- */

const AXIS = {
  stroke: "var(--muted-foreground)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const GRID_STROKE = "var(--border)";

/** Dark tooltip styling shared by every chart (no custom content component
 *  needed — keeps everything strictly typed). */
const TOOLTIP = {
  contentStyle: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--foreground)",
    boxShadow: "0 4px 16px rgba(0,0,0,0.45)",
  },
  itemStyle: { color: "var(--foreground)" },
  labelStyle: { color: "var(--muted-foreground)", marginBottom: 4 },
} as const;

const CURSOR_FILL = { fill: "var(--accent)", opacity: 0.35 };
const CURSOR_LINE = { stroke: "var(--border)" };

export const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function numberFormatter(value: number | string): string {
  return fmtNumber(typeof value === "number" ? value : Number(value));
}

/* Area (traffic over time) ----------------------------------------------- */

export function AreaTrend({
  data,
  height = 220,
  primaryLabel = "Executions",
  secondaryLabel = "Archived",
}: {
  data: Bucket[];
  height?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const hasSecondary = data.some((d) => d.secondary !== undefined);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="areaPrimary" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.4} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="areaSecondary" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-3)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--chart-3)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...AXIS} minTickGap={16} />
        <YAxis {...AXIS} width={40} tickFormatter={numberFormatter} />
        <Tooltip {...TOOLTIP} cursor={CURSOR_LINE} formatter={numberFormatter} />
        <Area
          type="monotone"
          dataKey="value"
          name={primaryLabel}
          stroke="var(--chart-1)"
          strokeWidth={2}
          fill="url(#areaPrimary)"
        />
        {hasSecondary && (
          <Area
            type="monotone"
            dataKey="secondary"
            name={secondaryLabel}
            stroke="var(--chart-3)"
            strokeWidth={2}
            fill="url(#areaSecondary)"
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* Column / bar (per-hour, per-30min, weekday) ---------------------------- */

export function ColumnSeries({
  data,
  height = 220,
  color = "var(--chart-1)",
  label = "Executions",
}: {
  data: Bucket[];
  height?: number;
  color?: string;
  label?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...AXIS} minTickGap={8} />
        <YAxis {...AXIS} width={40} tickFormatter={numberFormatter} />
        <Tooltip {...TOOLTIP} cursor={CURSOR_FILL} formatter={numberFormatter} />
        <Bar dataKey="value" name={label} fill={color} radius={[3, 3, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* Horizontal bars (largest tables / storage) ---------------------------- */

export interface HBarRow {
  label: string;
  value: number;
  /** Optional formatted string shown in the tooltip instead of the raw value. */
  display?: string;
}

export function HorizontalBars({
  data,
  height = 260,
  color = "var(--chart-2)",
  valueFormatter = numberFormatter,
}: {
  data: HBarRow[];
  height?: number;
  color?: string;
  valueFormatter?: (value: number | string) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        layout="vertical"
        data={data}
        margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
      >
        <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" {...AXIS} tickFormatter={valueFormatter} />
        <YAxis
          type="category"
          dataKey="label"
          {...AXIS}
          width={140}
          tick={{ fontSize: 11, fill: "var(--foreground)" }}
        />
        <Tooltip {...TOOLTIP} cursor={CURSOR_FILL} formatter={valueFormatter} />
        <Bar dataKey="value" fill={color} radius={[0, 3, 3, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* Pie / donut (archive breakdown) ---------------------------------------- */

export interface PieDatum {
  name: string;
  value: number;
}

export function PieBreakdown({
  data,
  height = 220,
  valueFormatter = numberFormatter,
}: {
  data: PieDatum[];
  height?: number;
  valueFormatter?: (value: number | string) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip {...TOOLTIP} formatter={valueFormatter} />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={52}
          outerRadius={80}
          paddingAngle={2}
          stroke="var(--card)"
          strokeWidth={2}
        >
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
