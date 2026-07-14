import {
  Globe,
  Clock,
  Webhook,
  Pencil,
  SplitSquareHorizontal,
  ListEnd,
  Repeat,
  CornerUpLeft,
  Filter,
  GitBranch,
  Code2,
  Database,
  Mail,
  MessageSquare,
  Timer,
  Braces,
  Merge,
  Play,
  Bot,
  Box,
  Table2,
  HardDrive,
  CalendarDays,
  Phone,
  Sparkles,
  Brain,
  FileSpreadsheet,
  Workflow,
  Send,
  Network,
  Boxes,
  Puzzle,
  type LucideIcon,
} from "lucide-react";

export type NodeCategory =
  | "trigger"
  | "transform"
  | "flow"
  | "code"
  | "database"
  | "communication"
  | "ai"
  | "app"
  | "core"
  | "extension";

export interface NodeDefinition {
  /** Canonical n8n node type, e.g. "n8n-nodes-base.httpRequest". */
  type: string;
  /** Human display name shown in the UI. */
  label: string;
  category: NodeCategory;
  /** Tile/icon brand color (raw value — this is data, not theme). */
  color: string;
  Icon: LucideIcon;
}

/**
 * Centralized node registry. Keyed by the FULL n8n node type so resolution is
 * never inferred from a node's display name. New node types should be added
 * here rather than hardcoding icons inside components.
 */
const REGISTRY: Record<string, Omit<NodeDefinition, "type">> = {
  // ---- Triggers ----
  "n8n-nodes-base.webhook": { label: "Webhook", category: "trigger", color: "#886cf5", Icon: Webhook },
  "n8n-nodes-base.respondToWebhook": { label: "Respond to Webhook", category: "core", color: "#886cf5", Icon: CornerUpLeft },
  "n8n-nodes-base.scheduleTrigger": { label: "Schedule Trigger", category: "trigger", color: "#31c4a5", Icon: Clock },
  "n8n-nodes-base.cron": { label: "Cron", category: "trigger", color: "#31c4a5", Icon: Clock },
  "n8n-nodes-base.manualTrigger": { label: "Manual Trigger", category: "trigger", color: "#909298", Icon: Play },
  "n8n-nodes-base.executeWorkflowTrigger": { label: "Execute Workflow Trigger", category: "trigger", color: "#ff9d4d", Icon: Workflow },

  // ---- Core / flow ----
  "n8n-nodes-base.httpRequest": { label: "HTTP Request", category: "core", color: "#0ba5ec", Icon: Globe },
  "n8n-nodes-base.set": { label: "Set", category: "transform", color: "#0ea5a5", Icon: Pencil },
  "n8n-nodes-base.editFields": { label: "Edit Fields", category: "transform", color: "#0ea5a5", Icon: Pencil },
  "n8n-nodes-base.if": { label: "IF", category: "flow", color: "#408a6c", Icon: GitBranch },
  "n8n-nodes-base.switch": { label: "Switch", category: "flow", color: "#408a6c", Icon: GitBranch },
  "n8n-nodes-base.merge": { label: "Merge", category: "flow", color: "#5c6bc0", Icon: Merge },
  "n8n-nodes-base.filter": { label: "Filter", category: "flow", color: "#5c6bc0", Icon: Filter },
  "n8n-nodes-base.splitOut": { label: "Split Out", category: "transform", color: "#5c6bc0", Icon: SplitSquareHorizontal },
  "n8n-nodes-base.aggregate": { label: "Aggregate", category: "transform", color: "#5c6bc0", Icon: Merge },
  "n8n-nodes-base.limit": { label: "Limit", category: "transform", color: "#5c6bc0", Icon: ListEnd },
  "n8n-nodes-base.itemLists": { label: "Item Lists", category: "transform", color: "#5c6bc0", Icon: ListEnd },
  "n8n-nodes-base.splitInBatches": { label: "Loop Over Items", category: "flow", color: "#5c6bc0", Icon: Repeat },
  "n8n-nodes-base.loopOverItems": { label: "Loop Over Items", category: "flow", color: "#5c6bc0", Icon: Repeat },
  "n8n-nodes-base.wait": { label: "Wait", category: "flow", color: "#804050", Icon: Timer },
  "n8n-nodes-base.noOp": { label: "No Operation", category: "core", color: "#909298", Icon: Box },
  "n8n-nodes-base.executeWorkflow": { label: "Execute Workflow", category: "flow", color: "#ff9d4d", Icon: Workflow },

  // ---- Code ----
  "n8n-nodes-base.code": { label: "Code", category: "code", color: "#ff6d5a", Icon: Code2 },
  "n8n-nodes-base.function": { label: "Function", category: "code", color: "#ff6d5a", Icon: Code2 },
  "n8n-nodes-base.functionItem": { label: "Function Item", category: "code", color: "#ff6d5a", Icon: Code2 },

  // ---- Databases ----
  "n8n-nodes-base.postgres": { label: "Postgres", category: "database", color: "#336791", Icon: Database },
  "n8n-nodes-base.mysql": { label: "MySQL", category: "database", color: "#00758f", Icon: Database },
  "n8n-nodes-base.mongoDb": { label: "MongoDB", category: "database", color: "#4ea94b", Icon: Database },
  "n8n-nodes-base.redis": { label: "Redis", category: "database", color: "#d82c20", Icon: Database },
  "n8n-nodes-base.supabase": { label: "Supabase", category: "database", color: "#3ecf8e", Icon: Database },
  "n8n-nodes-base.rabbitmq": { label: "RabbitMQ", category: "database", color: "#ff6600", Icon: Network },
  "n8n-nodes-base.kafka": { label: "Kafka", category: "database", color: "#231f20", Icon: Network },

  // ---- Communication ----
  "n8n-nodes-base.gmail": { label: "Gmail", category: "communication", color: "#cf4647", Icon: Mail },
  "n8n-nodes-base.emailSend": { label: "Send Email", category: "communication", color: "#cf4647", Icon: Send },
  "n8n-nodes-base.slack": { label: "Slack", category: "communication", color: "#e01e5a", Icon: MessageSquare },
  "n8n-nodes-base.discord": { label: "Discord", category: "communication", color: "#5865f2", Icon: MessageSquare },
  "n8n-nodes-base.telegram": { label: "Telegram", category: "communication", color: "#2aa0da", Icon: Send },
  "n8n-nodes-base.twilio": { label: "Twilio", category: "communication", color: "#f22f46", Icon: Phone },

  // ---- Google ----
  "n8n-nodes-base.googleSheets": { label: "Google Sheets", category: "app", color: "#0f9d58", Icon: FileSpreadsheet },
  "n8n-nodes-base.googleDrive": { label: "Google Drive", category: "app", color: "#1da462", Icon: HardDrive },
  "n8n-nodes-base.googleCalendar": { label: "Google Calendar", category: "app", color: "#4285f4", Icon: CalendarDays },

  // ---- Apps ----
  "n8n-nodes-base.airtable": { label: "Airtable", category: "app", color: "#fcb400", Icon: Table2 },
  "n8n-nodes-base.notion": { label: "Notion", category: "app", color: "#cfcfcf", Icon: Boxes },
  "n8n-nodes-base.clickup": { label: "ClickUp", category: "app", color: "#7b68ee", Icon: Boxes },
  "n8n-nodes-base.hubspot": { label: "HubSpot", category: "app", color: "#ff7a59", Icon: Boxes },
  "n8n-nodes-base.salesforce": { label: "Salesforce", category: "app", color: "#00a1e0", Icon: Boxes },
  "n8n-nodes-base.apify": { label: "Apify", category: "app", color: "#ff9012", Icon: Boxes },

  // ---- LangChain / AI ----
  "@n8n/n8n-nodes-langchain.agent": { label: "AI Agent", category: "ai", color: "#6b5b95", Icon: Bot },
  "@n8n/n8n-nodes-langchain.openAi": { label: "OpenAI", category: "ai", color: "#10a37f", Icon: Sparkles },
  "@n8n/n8n-nodes-langchain.lmChatOpenAi": { label: "OpenAI Chat Model", category: "ai", color: "#10a37f", Icon: Sparkles },
  "@n8n/n8n-nodes-langchain.anthropic": { label: "Anthropic", category: "ai", color: "#d4a27f", Icon: Brain },
  "@n8n/n8n-nodes-langchain.lmChatAnthropic": { label: "Anthropic Chat Model", category: "ai", color: "#d4a27f", Icon: Brain },
};

const GENERIC: Omit<NodeDefinition, "type"> = {
  label: "Node",
  category: "core",
  color: "#7d7f87",
  Icon: Braces,
};

const EXTENSION: Omit<NodeDefinition, "type"> = {
  label: "Extension Node",
  category: "extension",
  color: "#9aa0a6",
  Icon: Puzzle,
};

/** Humanize a camelCase / kebab node key into a display label. */
function humanize(key: string): string {
  const spaced = key
    .replace(/[-_]/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * Parse an n8n node type into vendor + operation parts.
 * Handles: "n8n-nodes-base.httpRequest", "@n8n/n8n-nodes-langchain.agent",
 * "community.apify.scraper", "n8n-nodes-vendor.thing".
 */
export function parseNodeType(type: string): { vendor: string; name: string } {
  if (!type) return { vendor: "", name: "" };
  const parts = type.split(".");
  const name = parts[parts.length - 1] ?? type;
  let vendor = "";
  const pkg = parts[0] ?? "";
  const m = pkg.match(/n8n-nodes-(?:langchain|base|(.+))/);
  if (m && m[1]) vendor = m[1];
  else if (parts.length >= 3) vendor = parts[1]; // e.g. community.apify.scraper
  else if (pkg.startsWith("@")) vendor = pkg.replace(/^@/, "").split("/")[0];
  return { vendor, name };
}

const cache = new Map<string, NodeDefinition>();

/**
 * Resolve any node type to a registry definition. Falls back to vendor-named
 * extension nodes (never to a Code node) for unknown types.
 */
export function resolveNodeType(type: string): NodeDefinition {
  if (!type) return { type, ...GENERIC };
  const cached = cache.get(type);
  if (cached) return cached;

  let def: NodeDefinition;
  if (REGISTRY[type]) {
    def = { type, ...REGISTRY[type] };
  } else {
    // Try matching by short name across registry (handles minor namespace drift).
    const { vendor, name } = parseNodeType(type);
    const short = name.toLowerCase();
    const byName = Object.entries(REGISTRY).find(
      ([k]) => k.split(".").pop()?.toLowerCase() === short,
    );
    if (byName) {
      def = { type, ...byName[1] };
    } else {
      // Unknown: present as a vendor-labelled extension node.
      const label = vendor
        ? `${humanize(vendor)}${name ? `: ${humanize(name)}` : ""}`
        : humanize(name);
      def = { type, ...EXTENSION, label: label || EXTENSION.label };
    }
  }
  cache.set(type, def);
  return def;
}