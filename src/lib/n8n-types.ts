// Types describing the n8n execution-log JSON shape we visualize.

export interface N8nItem {
  json: Record<string, unknown>;
  pairedItem?: unknown;
  binary?: Record<string, unknown>;
}

export interface N8nNodeRun {
  startTime: number;
  executionIndex: number;
  executionTime: number;
  executionStatus: string;
  source: Array<{
    previousNode: string;
    previousNodeOutput?: number;
    previousNodeRun?: number;
  }>;
  hints?: unknown[];
  error?: { message?: string; description?: string; [k: string]: unknown };
  data?: {
    main?: Array<N8nItem[] | null>;
    [k: string]: unknown;
  };
}

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  typeVersion?: number;
  position: [number, number];
  parameters?: Record<string, unknown>;
  webhookId?: string;
  disabled?: boolean;
  notes?: string;
}

export interface N8nConnectionTarget {
  node: string;
  type: string;
  index: number;
}

export interface N8nWorkflowData {
  id: string;
  name: string;
  active?: boolean;
  nodes: N8nNode[];
  connections: Record<string, Record<string, Array<N8nConnectionTarget[] | null>>>;
  settings?: Record<string, unknown>;
}

export interface N8nExecution {
  id: string;
  finished: boolean;
  mode: string;
  retryOf: string | null;
  retrySuccessId: string | null;
  status: string;
  createdAt: string;
  startedAt: string;
  stoppedAt: string;
  workflowId: string;
  data: {
    resultData: {
      runData: Record<string, N8nNodeRun[]>;
      lastNodeExecuted?: string;
      error?: { message?: string; [k: string]: unknown };
    };
    [k: string]: unknown;
  };
  workflowData: N8nWorkflowData;
  [k: string]: unknown;
}