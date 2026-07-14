import { resolveNodeType, type NodeDefinition } from "@/lib/n8n/node-registry";
import type { LucideIcon } from "lucide-react";

export interface NodeVisual {
  Icon: LucideIcon;
  /** tile background / icon color (raw value, not a theme token) */
  color: string;
  label: string;
  category: NodeDefinition["category"];
}

/**
 * Resolve a node's visual + metadata strictly from its n8n node TYPE.
 * Never infer from the node's display name. Backed by the centralized registry.
 */
export function getNodeVisual(type: string): NodeVisual {
  const def = resolveNodeType(type);
  return { Icon: def.Icon, color: def.color, label: def.label, category: def.category };
}

export { resolveNodeType };
