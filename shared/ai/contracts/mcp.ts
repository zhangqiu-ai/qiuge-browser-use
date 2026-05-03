export interface AiMcpServerConfig {
  id: string;
  name: string;
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  metadata?: Record<string, unknown>;
}

export interface AiMcpToolMapping {
  serverId: string;
  toolName: string;
  aiToolId: string;
}
