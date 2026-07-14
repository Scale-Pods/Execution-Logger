import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  FileUp,
  ChevronLeft,
  ChevronRight,
  Workflow as WorkflowIcon,
  ListOrdered,
  ListTree,
  Braces,
  Archive as ArchiveIcon,
} from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import { SAMPLE_LOG } from "@/lib/sample-log";
import { JsonInput } from "@/components/n8n/JsonInput";
import { ExecutionList } from "@/components/n8n/ExecutionList";
import { WorkflowCanvas } from "@/components/n8n/WorkflowCanvas";
import { LogsPanel } from "@/components/n8n/LogsPanel";
import { NodeDetailModal } from "@/components/n8n/NodeDetailModal";
import { SummaryBar } from "@/components/n8n/SummaryBar";
import { TimelineView } from "@/components/n8n/TimelineView";
import { JsonExplorer } from "@/components/n8n/JsonExplorer";
import {
  formatTimestamp,
  statusLabel,
  formatDuration,
  executionDuration,
  getRunOrder,
} from "@/lib/n8n-parser";
import { cn } from "@/lib/utils";

type MainView = "graph" | "timeline" | "tree" | "raw";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "n8n Execution Log Visualizer" },
      {
        name: "description",
        content:
          "Paste or upload any n8n execution log and replay it on an n8n-style workflow canvas with node input/output inspection.",
      },
      { property: "og:title", content: "n8n Execution Log Visualizer" },
      {
        property: "og:description",
        content:
          "Visualize n8n execution logs exactly like n8n: canvas, nodes, connections and data panels.",
      },
      { property: "og:url", content: "https://n8n-viz-insight.lovable.app/" },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/41532e40-5d1b-4209-82b6-7ba47159981f/id-preview-26f2c47b--11708508-808c-4d39-9c9f-c47673033f4c.lovable.app-1782497884391.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/41532e40-5d1b-4209-82b6-7ba47159981f/id-preview-26f2c47b--11708508-808c-4d39-9c9f-c47673033f4c.lovable.app-1782497884391.png",
      },
      {
        name: "twitter:description",
        content:
          "Visualize n8n execution logs exactly like n8n: canvas, nodes, connections and data panels.",
      },
    ],
    links: [{ rel: "canonical", href: "https://n8n-viz-insight.lovable.app/" }],
  }),
  component: Index,
});

function Index() {
  const [executions, setExecutions] = useState<N8nExecution[] | null>(SAMPLE_LOG);
  const [selected, setSelected] = useState(0);
  const [modalNode, setModalNode] = useState<N8nNode | null>(null);
  const [selectedNodeName, setSelectedNodeName] = useState<string | null>(null);
  const [focusSignal, setFocusSignal] = useState(0);
  const [view, setView] = useState<MainView>("graph");

  const exec = executions
    ? executions[Math.min(selected, executions.length - 1)]
    : null;

  // Next/previous node navigation in execution order.
  const stepNode = useCallback(
    (dir: 1 | -1) => {
      if (!exec) return;
      const order = getRunOrder(exec).map((e) => e.node);
      if (!order.length) return;
      const cur = selectedNodeName ? order.indexOf(selectedNodeName) : -1;
      const next = (cur + dir + order.length) % order.length;
      setSelectedNodeName(order[next]);
      setFocusSignal((s) => s + 1);
    },
    [exec, selectedNodeName],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === "j") stepNode(1);
      else if (e.key === "ArrowLeft" || e.key === "k") stepNode(-1);
      else if (e.key === "Enter" && selectedNodeName && exec) {
        const n = exec.workflowData.nodes.find((x) => x.name === selectedNodeName);
        if (n) setModalNode(n);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepNode, selectedNodeName, exec]);

  if (!executions || !exec) {
    return (
      <div className="relative">
        <Link
          to="/archive"
          className="absolute right-4 top-4 z-10 flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
        >
          <ArchiveIcon className="h-3.5 w-3.5" /> Execution Archive
        </Link>
        <JsonInput
          onLoad={(e) => {
            setExecutions(e);
            setSelected(0);
            setSelectedNodeName(null);
          }}
        />
      </div>
    );
  }

  const isError = exec.status === "error" || exec.status === "crashed";

  const views: { key: MainView; label: string; icon: typeof WorkflowIcon }[] = [
    { key: "graph", label: "Graph", icon: WorkflowIcon },
    { key: "timeline", label: "Timeline", icon: ListOrdered },
    { key: "tree", label: "JSON tree", icon: ListTree },
    { key: "raw", label: "Raw", icon: Braces },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* top bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-foreground">
            {exec.workflowData.name}
          </h1>
          <span className="text-xs text-muted-foreground">
            {formatTimestamp(exec.startedAt)} · ID#{exec.id} ·{" "}
            <span className={isError ? "text-error" : "text-success"}>
              {statusLabel(exec)}
            </span>{" "}
            in {formatDuration(executionDuration(exec))}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/archive"
            className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
          >
            <ArchiveIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Execution Archive</span>
          </Link>
          <div className="flex items-center overflow-hidden rounded-md border border-border">
            {views.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setView(key)}
                title={label}
                className={cn(
                  "flex h-7 items-center gap-1.5 px-2.5 text-xs font-medium",
                  view === key
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center overflow-hidden rounded-md border border-border">
            <button
              onClick={() => stepNode(-1)}
              title="Previous node (←)"
              aria-label="Previous node"
              className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => stepNode(1)}
              title="Next node (→)"
              aria-label="Next node"
              className="flex h-7 w-7 items-center justify-center border-l border-border text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => setExecutions(null)}
            className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
          >
            <FileUp className="h-3.5 w-3.5" /> Load another log
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* sidebar */}
        <aside className="w-64 shrink-0 border-r border-border">
          <ExecutionList
            executions={executions}
            selectedIndex={selected}
            onSelect={(i) => {
              setSelected(i);
              setSelectedNodeName(null);
            }}
          />
        </aside>

        {/* main: canvas + logs */}
        <main className="flex min-w-0 flex-1 flex-col">
          <SummaryBar exec={exec} />
          <div className="min-h-0 flex-1">
            {view === "graph" && (
              <WorkflowCanvas
                exec={exec}
                selectedNodeName={selectedNodeName}
                focusSignal={focusSignal}
                onNodeClick={(n) => setSelectedNodeName(n.name)}
                onNodeOpen={(n) => setModalNode(n)}
              />
            )}
            {view === "timeline" && (
              <TimelineView
                exec={exec}
                selectedNodeName={selectedNodeName}
                onNodeClick={(n) => setSelectedNodeName(n.name)}
                onNodeOpen={(n) => setModalNode(n)}
              />
            )}
            {view === "tree" && <JsonExplorer exec={exec} raw={false} />}
            {view === "raw" && <JsonExplorer exec={exec} raw={true} />}
          </div>
          {(view === "graph" || view === "timeline") && (
            <div className="h-56 shrink-0">
              <LogsPanel
                exec={exec}
                selectedNodeName={selectedNodeName}
                onNodeClick={(n) => setSelectedNodeName(n.name)}
                onNodeOpen={(n) => setModalNode(n)}
              />
            </div>
          )}
        </main>
      </div>

      {modalNode && (
        <NodeDetailModal
          exec={exec}
          node={modalNode}
          onClose={() => setModalNode(null)}
        />
      )}
    </div>
  );
}
