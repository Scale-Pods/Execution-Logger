import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import type { N8nExecution, N8nNode } from "@/lib/n8n-types";
import {
  nodesBounds,
  countNodeOutputItems,
  nodeStatus,
} from "@/lib/n8n-parser";
import { WorkflowNode, NODE_SIZE } from "./WorkflowNode";

interface Transform {
  x: number;
  y: number;
  k: number;
}

interface EdgeInfo {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  items: number;
  active: boolean;
}

export function WorkflowCanvas({
  exec,
  onNodeClick,
  onNodeOpen,
  selectedNodeName,
  focusSignal,
}: {
  exec: N8nExecution;
  onNodeClick: (node: N8nNode) => void;
  onNodeOpen: (node: N8nNode) => void;
  selectedNodeName?: string | null;
  focusSignal?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const [animate, setAnimate] = useState(false);
  const nodes = exec.workflowData?.nodes ?? [];
  const nodeByName = useMemo(
    () => new Map(nodes.map((n) => [n.name, n])),
    [nodes],
  );

  const fit = useCallback(() => {
    const el = containerRef.current;
    if (!el || !nodes.length) return;
    const b = nodesBounds(nodes);
    const w = b.maxX - b.minX + NODE_SIZE + 160;
    const h = b.maxY - b.minY + NODE_SIZE + 160;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    const k = Math.min(cw / w, ch / h, 1.5);
    const x = (cw - (b.maxX - b.minX) * k) / 2 - (b.minX - NODE_SIZE / 2) * k;
    const y = (ch - (b.maxY - b.minY) * k) / 2 - (b.minY - NODE_SIZE / 2) * k;
    setAnimate(true);
    setT({ x, y, k });
  }, [nodes]);

  const centerOnNode = useCallback(
    (name: string) => {
      const el = containerRef.current;
      const n = nodeByName.get(name);
      if (!el || !n) return;
      const k = Math.max(t.k, 0.9);
      const cx = n.position[0] + NODE_SIZE / 2;
      const cy = n.position[1] + NODE_SIZE / 2;
      setAnimate(true);
      setT({
        x: el.clientWidth / 2 - cx * k,
        y: el.clientHeight / 2 - cy * k,
        k,
      });
    },
    [nodeByName, t.k],
  );

  useEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exec.id]);

  // Center when an external focus signal fires (keyboard next/prev nav).
  useEffect(() => {
    if (focusSignal && selectedNodeName) centerOnNode(selectedNodeName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSignal]);

  // Pan
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(
    null,
  );
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setAnimate(false);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const nx = d.ox + (e.clientX - d.sx);
    const ny = d.oy + (e.clientY - d.sy);
    setT((p) => ({ ...p, x: nx, y: ny }));
  };
  const onPointerUp = () => (drag.current = null);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    setAnimate(false);
    setT((p) => {
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const k = Math.min(2.5, Math.max(0.2, p.k * factor));
      const x = mx - ((mx - p.x) * k) / p.k;
      const y = my - ((my - p.y) * k) / p.k;
      return { x, y, k };
    });
  };

  const zoomBtn = (factor: number) => {
    setAnimate(true);
    setT((p) => ({ ...p, k: Math.min(2.5, Math.max(0.2, p.k * factor)) }));
  };

  const reset = () => {
    setAnimate(true);
    setT({ x: 0, y: 0, k: 1 });
  };

  // Keyboard shortcuts: +/- zoom, 0 reset, f fit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "+" || e.key === "=") zoomBtn(1.2);
      else if (e.key === "-" || e.key === "_") zoomBtn(0.8);
      else if (e.key === "0") reset();
      else if (e.key.toLowerCase() === "f") fit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit]);

  // Build edges
  const edges = useMemo<EdgeInfo[]>(() => {
    const out: EdgeInfo[] = [];
    const conns = exec.workflowData.connections ?? {};
    for (const [from, byType] of Object.entries(conns)) {
      const src = nodeByName.get(from);
      if (!src) continue;
      const fromRan = nodeStatus(exec, from) !== "skipped";
      (byType.main ?? []).forEach((targets, outIdx) => {
        (targets ?? []).forEach((tg) => {
          const dst = nodeByName.get(tg.node);
          if (!dst) return;
          const dstRan = nodeStatus(exec, tg.node) !== "skipped";
          out.push({
            id: `${from}-${outIdx}-${tg.node}-${tg.index}`,
            x1: src.position[0] + NODE_SIZE,
            y1: src.position[1] + NODE_SIZE / 2,
            x2: dst.position[0],
            y2: dst.position[1] + NODE_SIZE / 2,
            items: countNodeOutputItems(exec, from, outIdx),
            active: fromRan && dstRan,
          });
        });
      });
    }
    return out;
  }, [exec, nodeByName]);

  return (
    <div
      ref={containerRef}
      className="canvas-hatch relative h-full w-full overflow-hidden"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onWheel={onWheel}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        fit();
      }}
      style={{ cursor: drag.current ? "grabbing" : "grab" }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          transform: `translate(${t.x}px, ${t.y}px) scale(${t.k})`,
          transition: animate ? "transform 250ms ease-out" : "none",
        }}
      >
        {/* edges */}
        <svg
          className="pointer-events-none absolute overflow-visible"
          style={{ left: 0, top: 0 }}
        >
          {edges.map((e) => {
            const dx = Math.max(40, Math.abs(e.x2 - e.x1) * 0.5);
            const path = `M ${e.x1} ${e.y1} C ${e.x1 + dx} ${e.y1}, ${e.x2 - dx} ${e.y2}, ${e.x2} ${e.y2}`;
            const mx = (e.x1 + e.x2) / 2;
            const my = (e.y1 + e.y2) / 2;
            return (
              <g key={e.id}>
                <path
                  d={path}
                  fill="none"
                  stroke={e.active ? "var(--node-accent)" : "var(--edge)"}
                  strokeWidth={e.active ? 1.75 : 1.25}
                  strokeOpacity={e.active ? 1 : 0.45}
                  markerEnd="url(#arrow)"
                />
                {e.items > 0 && (
                  <foreignObject x={mx - 28} y={my - 24} width={56} height={18}>
                    <div className="flex justify-center">
                      <span className="rounded bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {e.items} item{e.items === 1 ? "" : "s"}
                      </span>
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--node-accent)" />
            </marker>
          </defs>
        </svg>

        {/* nodes */}
        {nodes.map((n) => (
          <div
            key={n.id}
            className="absolute"
            style={{ left: n.position[0], top: n.position[1] }}
          >
            <WorkflowNode
              node={n}
              exec={exec}
              selected={selectedNodeName === n.name}
              onClick={() => onNodeClick(n)}
              onOpen={() => onNodeOpen(n)}
            />
          </div>
        ))}
      </div>

      {/* controls */}
      <div className="absolute bottom-4 left-4 flex gap-2">
        {[
          { icon: Maximize, fn: fit, label: "Fit view" },
          { icon: ZoomIn, fn: () => zoomBtn(1.2), label: "Zoom in" },
          { icon: ZoomOut, fn: () => zoomBtn(0.8), label: "Zoom out" },
          { icon: RotateCcw, fn: reset, label: "Reset view" },
        ].map(({ icon: Icon, fn, label }) => (
          <button
            key={label}
            onClick={fn}
            aria-label={label}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow hover:text-foreground"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
    </div>
  );
}