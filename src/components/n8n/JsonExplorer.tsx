import { useMemo, useState } from "react";
import { ChevronRight, ChevronDown, Download, Copy, Check } from "lucide-react";
import type { N8nExecution } from "@/lib/n8n-types";
import { cn } from "@/lib/utils";

function download(name: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function valueType(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

/** Lazy, collapse-by-default tree node. Children only mount when expanded. */
function TreeNode({
  name,
  value,
  path,
  depth,
}: {
  name: string;
  value: unknown;
  path: string;
  depth: number;
}) {
  const t = valueType(value);
  const isContainer = t === "object" || t === "array";
  const [open, setOpen] = useState(depth < 1);
  const [copied, setCopied] = useState(false);

  const copyPath = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(path);
    setCopied(true);
    setTimeout(() => setCopied(false), 1000);
  };

  if (!isContainer) {
    return (
      <div
        className="group flex items-center gap-2 py-0.5"
        style={{ paddingLeft: depth * 14 + 20 }}
      >
        <span className="text-sky-300">{name}</span>
        <span className="text-muted-foreground">:</span>
        <span className={cn(t === "string" ? "text-emerald-300" : "text-amber-300", "truncate")}>
          {t === "string" ? `"${String(value)}"` : String(value)}
        </span>
        <button
          onClick={copyPath}
          title="Copy JSON path"
          className="opacity-0 transition-opacity group-hover:opacity-100"
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
        </button>
      </div>
    );
  }

  const entries =
    t === "array"
      ? (value as unknown[]).map((v, i) => [String(i), v] as const)
      : Object.entries(value as Record<string, unknown>);

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-center gap-1 py-0.5 text-left hover:bg-muted/30"
        style={{ paddingLeft: depth * 14 + 4 }}
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className="text-sky-300">{name}</span>
        <span className="text-muted-foreground">
          {t === "array" ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open &&
        entries.map(([k, v]) => (
          <TreeNode key={k} name={k} value={v} path={`${path}.${k}`} depth={depth + 1} />
        ))}
    </div>
  );
}

export function JsonExplorer({
  exec,
  raw,
}: {
  exec: N8nExecution;
  raw: boolean;
}) {
  const text = useMemo(() => JSON.stringify(exec, null, 2), [exec]);
  const large = text.length > 2_000_000; // ~2MB rendered guard
  const [forceRaw, setForceRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  const Toolbar = (
    <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
      <span className="text-muted-foreground">
        {(text.length / 1024).toFixed(0)} KB {raw ? "raw JSON" : "JSON tree"}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => {
            navigator.clipboard?.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className="flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-accent"
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />} Copy
        </button>
        <button
          onClick={() => download(`execution-${exec.id}.json`, text)}
          className="flex items-center gap-1 rounded border border-border px-2 py-1 hover:bg-accent"
        >
          <Download className="h-3 w-3" /> Download
        </button>
      </div>
    </div>
  );

  if (raw) {
    return (
      <div className="flex h-full flex-col">
        {Toolbar}
        {large && !forceRaw ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              This payload is large ({(text.length / 1024 / 1024).toFixed(1)} MB). Rendering it
              inline may slow the browser.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => download(`execution-${exec.id}.json`, text)}
                className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Download instead
              </button>
              <button
                onClick={() => setForceRaw(true)}
                className="rounded-md border border-border px-4 py-2 text-sm"
              >
                Render anyway
              </button>
            </div>
          </div>
        ) : (
          <pre className="n8n-scroll flex-1 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[12px] leading-relaxed text-foreground">
            {text}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {Toolbar}
      <div className="n8n-scroll flex-1 overflow-auto p-2 font-mono text-[12.5px]">
        <TreeNode name="execution" value={exec} path="$" depth={0} />
      </div>
    </div>
  );
}
