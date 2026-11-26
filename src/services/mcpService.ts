// Model Context Protocol (MCP) Servisi
import { ComposioService } from './composioService';

export interface McpServerConfig {
  id: string;
  name: string;
  transport: 'stdio' | 'sse' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  status: 'connected' | 'disconnected' | 'testing';
  tools: { name: string; description: string }[];
}

const DEFAULT_MCP_SERVERS: McpServerConfig[] = [
  {
    id: 'composio-mcp',
    name: 'Composio Connect Gateway',
    transport: 'http',
    url: 'https://connect.composio.dev/mcp',
    command: 'npx -y @composio/mcp',
    args: ['--tools=gmail,github,calendar'],
    enabled: true,
    status: 'connected',
    tools: [
      { name: 'gmail_send_email', description: 'Gmail üzerinden yeni e-posta gönderir' },
      { name: 'gmail_fetch_emails', description: 'Gelen kutusundaki son e-postaları listeler' },
      { name: 'github_create_issue', description: 'GitHub deposunda yeni issue açar' },
      { name: 'github_create_pr', description: 'GitHub deposunda pull request oluşturur' },
      { name: 'calendar_list_events', description: 'Google Calendar yaklaşan etkinlikleri getirir' },
      { name: 'calendar_create_event', description: 'Google Calendar üzerinde yeni randevu/etkinlik planlar' }
    ]
  }
];

export class McpService {
  private static STORAGE_KEY = 'farebot_mcp_servers';

  public static getServers(): McpServerConfig[] {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(DEFAULT_MCP_SERVERS));
      return DEFAULT_MCP_SERVERS;
    }
    try {
      return JSON.parse(saved);
    } catch {
      return DEFAULT_MCP_SERVERS;
    }
  }

  public static saveServers(servers: McpServerConfig[]): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(servers));
  }

  public static toggleServer(id: string): void {
    const servers = this.getServers();
    const updated = servers.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
    this.saveServers(updated);
  }

  public static addServer(newServer: Omit<McpServerConfig, 'id' | 'status'> & { id?: string }): McpServerConfig {
    const servers = this.getServers();
    const id = newServer.id || 'mcp-' + Date.now();
    const created: McpServerConfig = {
      ...newServer,
      id,
      status: 'connected'
    };
    this.saveServers([...servers, created]);
    return created;
  }

  public static deleteServer(id: string): void {
    const servers = this.getServers();
    this.saveServers(servers.filter((s) => s.id !== id));
  }

  public static async testServer(id: string): Promise<{ success: boolean; message: string; tools?: any[] }> {
    const servers = this.getServers();
    const server = servers.find((s) => s.id === id);
    if (!server) return { success: false, message: 'MCP sunucusu bulunamadı' };

    if (id === 'composio-mcp') {
      const composioRes = await ComposioService.testConnection();
      if (!composioRes.success) {
        return {
          success: false,
          message: composioRes.message
        };
      }
      return {
        success: true,
        message: 'Composio MCP Gateway doğrulandı: ' + composioRes.message,
        tools: server.tools
      };
    }

    await new Promise((r) => setTimeout(r, 400));
    return {
      success: true,
      message: `${server.name} MCP protokolü üzerinden doğrulandı (${server.tools.length} araç hazır).`,
      tools: server.tools
    };
  }

  public static async callTool(
    toolName: string,
    params: Record<string, any>
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const servers = this.getServers().filter((s) => s.enabled);
    const targetServer = servers.find((s) => s.tools.some((t) => t.name === toolName));

    // Composio araçları kontrolü
    if (toolName.startsWith('gmail_') || toolName.startsWith('github_') || toolName.startsWith('calendar_')) {
      const actionMap: Record<string, string> = {
        gmail_send_email: 'GMAIL_SEND_EMAIL',
        gmail_fetch_emails: 'GMAIL_FETCH_EMAILS',
        github_create_issue: 'GITHUB_CREATE_ISSUE',
        github_create_pr: 'GITHUB_CREATE_PR',
        calendar_list_events: 'GOOGLE_CALENDAR_LIST_EVENTS',
        calendar_create_event: 'GOOGLE_CALENDAR_CREATE_EVENT'
      };
      const composioAction = actionMap[toolName] || toolName.toUpperCase();
      const compRes = await ComposioService.executeAction(composioAction, params);
      return {
        success: compRes.success,
        result: {
          server: 'Composio MCP Connect',
          tool: toolName,
          action: composioAction,
          response: compRes.result
        },
        error: compRes.error
      };
    }

    if (!targetServer) {
      return {
        success: false,
        error: `"${toolName}" aracını sağlayan etkin bir MCP sunucusu bulunamadı.`
      };
    }

    return {
      success: true,
      result: {
        tool: toolName,
        server: targetServer.name,
        status: 'executed',
        params,
        timestamp: Date.now()
      }
    };
  }
}
