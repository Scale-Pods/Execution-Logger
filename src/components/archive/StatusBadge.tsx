import { CheckCircle2, XCircle, Loader2, Clock, HelpCircle } from "lucide-react";
import { statusKind } from "@/lib/archive-api";
import { cn } from "@/lib/utils";

const KIND_CONFIG = {
  success: {
    icon: CheckCircle2,
    label: "Success",
    className: "bg-success/15 text-success border-success/30",
  },
  error: {
    icon: XCircle,
    label: "Error",
    className: "bg-error/15 text-error border-error/30",
  },
  running: {
    icon: Loader2,
    label: "Running",
    className: "bg-node-accent/15 text-node-accent border-node-accent/30",
    spin: true,
  },
  pending: {
    icon: Clock,
    label: "Waiting",
    className: "bg-warning/15 text-warning border-warning/30",
  },
  unknown: {
    icon: HelpCircle,
    label: "Unknown",
    className: "bg-muted text-muted-foreground border-border",
  },
} as const;

export function StatusBadge({ status }: { status?: string }) {
  const kind = statusKind(status);
  const cfg = KIND_CONFIG[kind];
  const Icon = cfg.icon;
  const label = kind === "unknown" && status ? status : cfg.label;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none",
        cfg.className,
      )}
    >
      <Icon className={cn("h-3 w-3 shrink-0", "spin" in cfg && cfg.spin && "animate-spin")} />
      {label}
    </span>
  );
}
