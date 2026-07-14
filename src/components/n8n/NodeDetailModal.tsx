import { useState } from "react";
import { X, CheckCircle2, Info, Copy, Check, AlertTriangle } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import {
  getNodeInputItems,
  getNodeOutputItems,
  getNodeRun,
  getNodeError,
  nodeOutputBranchCount,
  formatFullTimestamp,
  formatDuration,
} from "@/lib/n8n-parser";
import { getNodeVisual } from "@/lib/node-icons";
import { DataViewer, ViewToggle, type ViewMode } from "./DataViewer";
import { cn } from "@/lib/utils";

/* ---------- helpers ---------- */

function humanizeParam(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function CopyButton({ data }: { data: unknown }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard
          ?.writeText(JSON.stringify(data, null, 2))
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          });
      }}
      title="Copy as JSON"
      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function MetaRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{k}</span>
      <span className="truncate font-mono text-[11px] text-foreground">{v}</span>
    </div>
  );
}

/* ---------- ParamValue: smart value renderer ---------- */

function ParamValue({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="block px-3 py-2 text-muted-foreground">—</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span
        className={cn(
          "block px-3 py-2 font-mono text-xs font-semibold",
          value ? "text-success" : "text-error",
        )}
      >
        {String(value)}
      </span>
    );
  }

  if (typeof value === "number") {
    return (
      <span className="block px-3 py-2 font-mono text-xs text-foreground">
        {String(value)}
      </span>
    );
  }

  if (typeof value === "object") {
    return (
      <pre className="max-h-64 overflow-auto n8n-scroll p-3 font-mono text-[11px] leading-relaxed text-foreground">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  const str = String(value);
  if (str === "") {
    return <span className="block px-3 py-2 text-muted-foreground">—</span>;
  }

  // Multi-line → preserve as code block (Js Code, JSON strings, etc.)
  if (str.includes("\n")) {
    return (
      <pre className="max-h-64 overflow-auto n8n-scroll whitespace-pre-wrap p-3 font-mono text-[11px] leading-relaxed text-foreground">
        {str}
      </pre>
    );
  }

  // n8n expressions {{ }} or = prefix → monospace in primary color
  if (str.startsWith("={{") || str.startsWith("{{")) {
    return (
      <span className="block px-3 py-1.5 font-mono text-[11px] text-primary/90">
        {str}
      </span>
    );
  }

  return <span className="block px-3 py-2 text-sm text-foreground">{str}</span>;
}

/* ---------- ParametersPane ---------- */

function ParametersPane({ node }: { node: N8nNode }) {
  const params = node.parameters ?? {};
  const entries = Object.entries(params).filter(([, v]) => v !== undefined);

  if (entries.length === 0) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        This node has no configured parameters.
      </p>
    );
  }

  return (
    <div className="space-y-3 p-4">
      {entries.map(([k, v]) => {
        const isComplex =
          typeof v === "object" ||
          (typeof v === "string" && v.includes("\n"));
        return (
          <div key={k} className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {humanizeParam(k)}
            </label>
            <div
              className={cn(
                "overflow-hidden rounded-md border border-input",
                isComplex ? "bg-input/20" : "bg-input/40",
              )}
            >
              <ParamValue value={v} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- SettingsPane ---------- */

function SettingsPane({ node }: { node: N8nNode }) {
  const rows: [string, string][] = [
    ["Type", node.type],
    ["Type version", String(node.typeVersion ?? "—")],
    ["Node ID", node.id],
    ["Position", node.position.join(", ")],
  ];
  if (node.webhookId) rows.push(["Webhook ID", node.webhookId]);
  return (
    <div className="space-y-3 p-4">
      {rows.map(([k, v]) => (
        <div key={k} className="space-y-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {k}
          </label>
          <div className="rounded-md border border-input bg-input/40 px-3 py-2 font-mono text-xs text-foreground">
            {v}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- IOPane ---------- */

function IOPane({
  label,
  count,
  mode,
  onMode,
  children,
  ok,
  copyData,
  sourceNode,
}: {
  label: string;
  count: number;
  mode: ViewMode;
  onMode: (m: ViewMode) => void;
  children: React.ReactNode;
  ok?: boolean;
  copyData?: unknown;
  sourceNode?: string;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Pane header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          {ok && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
          {sourceNode && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
              from {sourceNode}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {copyData !== undefined && <CopyButton data={copyData} />}
          <ViewToggle mode={mode} onChange={onMode} />
        </div>
      </div>

      {/* Item count row */}
      <div className="flex items-center border-b border-border/50 px-4 py-1 text-xs text-muted-foreground">
        {count} item{count === 1 ? "" : "s"}
      </div>

      <div className="min-h-0 flex-1 overflow-auto n8n-scroll px-2 pb-4 pt-1">
        {children}
      </div>
    </div>
  );
}

/* ---------- Main modal ---------- */

export function NodeDetailModal({
  exec,
  node,
  onClose,
}: {
  exec: N8nExecution;
  node: N8nNode;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"parameters" | "settings">("parameters");
  const [inMode, setInMode] = useState<ViewMode>("schema");
  const [outMode, setOutMode] = useState<ViewMode>("table");

  const input = getNodeInputItems(exec, node.name);
  const output = getNodeOutputItems(exec, node.name);
  const run = getNodeRun(exec, node.name);
  const error = getNodeError(exec, node.name);
  const branches = nodeOutputBranchCount(node, exec);
  const { Icon, color } = getNodeVisual(node.type);
  const sourceNode = run?.source?.[0]?.previousNode;
  const isSuccess = run?.executionStatus === "success";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 sm:p-8">
      <div className="flex h-full max-h-[92vh] w-full max-w-[1400px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl">

        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-3">
            {/* Colored icon box — same style as WorkflowNode */}
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: color }}
            >
              <Icon className="h-4 w-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{node.name}</h2>
              {run && (
                <p className="text-[11px] text-muted-foreground">
                  <span className={isSuccess ? "text-success" : "text-error"}>
                    {isSuccess ? "Success" : run.executionStatus}
                  </span>
                  {" · "}
                  {formatDuration(run.executionTime)}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── 3 panes ── */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-3">

          {/* INPUT */}
          <div className="min-h-0 border-b border-border md:border-b-0 md:border-r">
            <IOPane
              label="Input"
              count={input.length}
              mode={inMode}
              onMode={setInMode}
              copyData={input.map((it) => it.json)}
              sourceNode={sourceNode}
            >
              <DataViewer items={input} mode={inMode} />
            </IOPane>
          </div>

          {/* PARAMETERS */}
          <div className="flex min-h-0 flex-col border-b border-border md:border-b-0 md:border-r">
            {/* Tab bar: Parameters | Settings */}
            <div className="flex items-center border-b border-border px-4">
              {(["parameters", "settings"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "border-b-2 py-2.5 pr-4 text-xs font-semibold capitalize transition-colors",
                    tab === t
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-auto n8n-scroll">
              {tab === "parameters" ? (
                <ParametersPane node={node} />
              ) : (
                <SettingsPane node={node} />
              )}

              {/* Error block */}
              {error && (
                <div className="mx-4 my-3 rounded-md border border-error/40 bg-error/10 p-3 text-xs text-error">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5" /> Node error
                  </div>
                  <p className="break-words">{error.message ?? "Unknown error"}</p>
                  {error.description && (
                    <p className="mt-1 break-words opacity-80">{error.description}</p>
                  )}
                </div>
              )}

              {/* Run details */}
              {run && (
                <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-foreground">
                    <Info className="h-3.5 w-3.5" /> Run details
                  </div>
                  <div className="space-y-1.5">
                    <MetaRow k="Status" v={run.executionStatus} />
                    <MetaRow k="Duration" v={formatDuration(run.executionTime)} />
                    <MetaRow k="Started" v={formatFullTimestamp(run.startTime)} />
                    <MetaRow k="Items out" v={String(output.length)} />
                    <MetaRow k="Branches" v={String(branches)} />
                    {run.source?.[0]?.previousNode && (
                      <MetaRow
                        k="Source node"
                        v={`${run.source[0].previousNode} (out ${run.source[0].previousNodeOutput ?? 0})`}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* OUTPUT */}
          <div className="min-h-0">
            <IOPane
              label="Output"
              count={output.length}
              mode={outMode}
              onMode={setOutMode}
              ok={isSuccess}
              copyData={output.map((it) => it.json)}
            >
              <DataViewer items={output} mode={outMode} />
            </IOPane>
          </div>
        </div>
      </div>
    </div>
  );
}
