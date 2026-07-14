import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import type { N8nItem } from "@/lib/n8n-types";
import { cn } from "@/lib/utils";

export type ViewMode = "schema" | "table" | "json" | "binary";

function valueType(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

function typeBadge(t: string) {
  const letter =
    t === "string"
      ? "T"
      : t === "number"
        ? "#"
        : t === "boolean"
          ? "B"
          : t === "array"
            ? "[]"
            : t === "object"
              ? "{}"
              : "∅";
  return (
    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-muted px-1 text-[10px] font-semibold text-muted-foreground">
      {letter}
    </span>
  );
}

/* ---------- Schema view (collapsible tree) ---------- */
function SchemaNode({
  name,
  value,
  depth,
}: {
  name: string;
  value: unknown;
  depth: number;
}) {
  const t = valueType(value);
  const isContainer = t === "object" || t === "array";
  const [open, setOpen] = useState(depth < 1);

  if (!isContainer) {
    return (
      <div
        className="flex items-center gap-2 py-1"
        style={{ paddingLeft: depth * 16 + 8 }}
      >
        {typeBadge(t)}
        <span className="text-foreground">{name}</span>
        <span className="truncate text-muted-foreground">
          {t === "string" ? String(value) : t === "null" ? "[null]" : String(value)}
        </span>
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
        className="flex w-full items-center gap-1.5 py-1 text-left hover:bg-muted/40"
        style={{ paddingLeft: depth * 16 + 4 }}
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        {typeBadge(t)}
        <span className="text-foreground">{name}</span>
        <span className="text-xs text-muted-foreground">
          {t === "array" ? `[${entries.length}]` : ""}
        </span>
      </button>
      {open &&
        entries.map(([k, v]) => (
          <SchemaNode key={k} name={k} value={v} depth={depth + 1} />
        ))}
    </div>
  );
}

function SchemaView({ items }: { items: N8nItem[] }) {
  if (!items.length) return <EmptyBranch />;
  return (
    <div className="font-mono text-[13px]">
      {items.map((item, i) => (
        <div key={i} className="border-b border-border/40 py-1 last:border-0">
          {Object.entries(item.json ?? {}).map(([k, v]) => (
            <SchemaNode key={k} name={k} value={v} depth={0} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- Table view ---------- */
function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function TableView({ items }: { items: N8nItem[] }) {
  if (!items.length) return <EmptyBranch />;
  const columns = Array.from(
    items.reduce((set, it) => {
      Object.keys(it.json ?? {}).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  if (!columns.length) return <EmptyBranch />;
  return (
    <div className="overflow-auto n8n-scroll">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c}
                className="border border-border bg-muted/60 px-3 py-1.5 text-left font-semibold text-foreground"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td
                  key={c}
                  className="max-w-[280px] truncate border border-border px-3 py-1.5 text-muted-foreground"
                  title={cellText((it.json ?? {})[c])}
                >
                  {cellText((it.json ?? {})[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- JSON view ---------- */
function JsonView({ items }: { items: N8nItem[] }) {
  if (!items.length) return <EmptyBranch />;
  const data = items.map((it) => it.json);
  return (
    <pre className="overflow-auto n8n-scroll whitespace-pre-wrap break-words rounded bg-background/40 p-3 font-mono text-[12.5px] leading-relaxed text-foreground">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function EmptyBranch() {
  return (
    <div className="px-2 py-6 text-sm text-muted-foreground">
      No fields - node executed, but no items were sent on this branch
    </div>
  );
}

/* ---------- Binary view ---------- */
function BinaryView({ items }: { items: N8nItem[] }) {
  const rows = items.flatMap((it, i) =>
    Object.entries(it.binary ?? {}).map(([key, meta]) => ({ i, key, meta })),
  );
  if (!rows.length)
    return (
      <div className="px-2 py-6 text-sm text-muted-foreground">
        No binary data on this branch.
      </div>
    );
  return (
    <div className="space-y-2 p-1 font-mono text-[12.5px]">
      {rows.map(({ i, key, meta }) => {
        const m = (meta ?? {}) as Record<string, unknown>;
        return (
          <div
            key={`${i}-${key}`}
            className="rounded border border-border bg-background/40 p-2"
          >
            <div className="mb-1 font-semibold text-foreground">
              item {i} · {key}
            </div>
            <div className="text-muted-foreground">
              {m.fileName ? <div>fileName: {String(m.fileName)}</div> : null}
              {m.mimeType ? <div>mimeType: {String(m.mimeType)}</div> : null}
              {m.fileSize ? <div>fileSize: {String(m.fileSize)}</div> : null}
              {m.fileExtension ? <div>ext: {String(m.fileExtension)}</div> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DataViewer({
  items,
  mode,
}: {
  items: N8nItem[];
  mode: ViewMode;
}) {
  if (mode === "table") return <TableView items={items} />;
  if (mode === "json") return <JsonView items={items} />;
  if (mode === "binary") return <BinaryView items={items} />;
  return <SchemaView items={items} />;
}

const VIEW_OPTS: { value: ViewMode; label: string }[] = [
  { value: "schema", label: "Schema" },
  { value: "table", label: "Table" },
  { value: "json", label: "JSON" },
  { value: "binary", label: "Binary" },
];

export function ViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (m: ViewMode) => void;
}) {
  return (
    <div className="flex overflow-hidden rounded border border-border text-xs">
      {VIEW_OPTS.map((o, i) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "px-2.5 py-1 font-medium transition-colors",
            i < VIEW_OPTS.length - 1 && "border-r border-border",
            mode === o.value
              ? "bg-accent text-foreground"
              : "bg-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}