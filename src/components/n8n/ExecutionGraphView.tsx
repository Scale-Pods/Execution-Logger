import { useState } from "react";
import { PanelBottomClose, PanelBottomOpen, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import {
  getNodeInputItems,
  getNodeOutputItems,
  getNodeRun,
  getNodeError,
  formatDuration,
} from "@/lib/n8n-parser";
import { getNodeVisual } from "@/lib/node-icons";
import { WorkflowCanvas } from "./WorkflowCanvas";
import { LogsPanel } from "./LogsPanel";
import { DataViewer, ViewToggle, type ViewMode } from "./DataViewer";
import { cn } from "@/lib/utils";

/**
 * n8n-style execution view: a large workflow graph with a collapsible bottom
 * panel. Clicking a node (in the canvas or the logs list) selects it and shows
 * its Input/Output data below; double-clicking opens the full node modal.
 */
export function ExecutionGraphView({
  exec,
  onNodeOpen,
}: {
  exec: N8nExecution;
  onNodeOpen: (node: N8nNode) => void;
}) {
  const [selected, setSelected] = useState<N8nNode | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [focusSignal, setFocusSignal] = useState(0);

  const select = (node: N8nNode) => {
    setSelected(node);
    if (!panelOpen) setPanelOpen(true);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Graph */}
      <div className="relative min-h-0 flex-1">
        <WorkflowCanvas
          exec={exec}
          selectedNodeName={selected?.name}
          onNodeClick={select}
          onNodeOpen={onNodeOpen}
          focusSignal={focusSignal}
        />
        {!panelOpen && (
          <button
            onClick={() => setPanelOpen(true)}
            className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow hover:bg-accent/40"
          >
            <PanelBottomOpen className="h-4 w-4" /> Show data
          </button>
        )}
      </div>

      {/* Bottom data panel */}
      {panelOpen && (
        <div className="flex h-[42%] min-h-[220px] shrink-0 border-t border-border bg-card">
          {/* Logs list */}
          <div className="w-72 shrink-0 border-r border-border">
            <LogsPanel
              exec={exec}
              selectedNodeName={selected?.name}
              onNodeClick={(node) => {
                select(node);
                setFocusSignal((s) => s + 1);
              }}
              onNodeOpen={onNodeOpen}
            />
          </div>

          {/* Selected node Input / Output */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <span className="truncate text-sm font-semibold text-foreground">
                {selected ? selected.name : "Select a node to inspect its data"}
              </span>
              <button
                onClick={() => setPanelOpen(false)}
                className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <PanelBottomClose className="h-4 w-4" /> Hide
              </button>
            </div>
            {selected ? (
              <NodeIO exec={exec} node={selected} onOpen={() => onNodeOpen(selected)} />
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                Click any node in the graph or the logs to view its input and output.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NodeIO({
  exec,
  node,
  onOpen,
}: {
  exec: N8nExecution;
  node: N8nNode;
  onOpen: () => void;
}) {
  const [tab, setTab] = useState<"input" | "output">("input");
  const [inMode, setInMode] = useState<ViewMode>("schema");
  const [outMode, setOutMode] = useState<ViewMode>("table");
  const input = getNodeInputItems(exec, node.name);
  const output = getNodeOutputItems(exec, node.name);
  const run = getNodeRun(exec, node.name);
  const error = getNodeError(exec, node.name);
  const ok = run?.executionStatus === "success";
  const { Icon, color } = getNodeVisual(node.type);
  const sourceNode = run?.source?.[0]?.previousNode;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Node status bar */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} />
        <span className="font-medium text-foreground">{node.name}</span>
        <span className="mx-1 opacity-40">·</span>
        {run ? (
          ok ? (
            <span className="flex items-center gap-1 text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Success
            </span>
          ) : (
            <span className="flex items-center gap-1 text-error">
              <AlertCircle className="h-3.5 w-3.5" /> {run.executionStatus}
            </span>
          )
        ) : (
          <span>Not executed</span>
        )}
        {run && <span className="opacity-60">· {formatDuration(run.executionTime)}</span>}
        <button
          onClick={onOpen}
          className="ml-auto flex items-center gap-1 rounded px-2 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="h-3 w-3" /> Expand
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-2 rounded-md border border-error/40 bg-error/10 p-2.5 text-xs text-error">
          <div className="mb-0.5 font-semibold">Node error</div>
          <p className="break-words">{error.message ?? "Unknown error"}</p>
          {error.description && (
            <p className="mt-1 break-words opacity-80">{error.description}</p>
          )}
        </div>
      )}

      {/* Input / Output tabs — n8n style */}
      <div className="flex items-center justify-between border-b border-border px-3">
        <div className="flex">
          {(["input", "output"] as const).map((t) => {
            const count = t === "input" ? input.length : output.length;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "border-b-2 px-4 py-2 text-xs font-semibold capitalize transition-colors",
                  tab === t
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t === "input" ? "Input" : "Output"}
                <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {count}
                </span>
                {t === "input" && sourceNode && (
                  <span className="ml-2 text-[10px] text-muted-foreground opacity-70">
                    from {sourceNode}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <ViewToggle
          mode={tab === "input" ? inMode : outMode}
          onChange={tab === "input" ? setInMode : setOutMode}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-auto n8n-scroll px-2 py-2">
        {tab === "input" ? (
          <DataViewer items={input} mode={inMode} />
        ) : (
          <DataViewer items={output} mode={outMode} />
        )}
      </div>
    </div>
  );
}
