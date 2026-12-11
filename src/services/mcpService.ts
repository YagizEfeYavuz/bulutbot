// Model Context Protocol (MCP) Servisi
// Gerçek istemci Electron ana sürecinde çalışır (electron/mcpClient.cjs); burası yapılandırma
// ve sonuç dönüştürme katmanıdır. Masaüstü köprüsü yoksa çağrılar açıkça hata döner.
import { ComposioService } from './composioService';

export interface McpServerConfig {
  id: string;
  name: string;
  transport: 'stdio' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  headers?: Record<string, string>;
  enabled: boolean;
  /** disconnected: henüz doğrulanmadı, connected: son test başarılı, error: son test başarısız */
  status: 'connected' | 'disconnected' | 'error';
  lastError?: string;
  tools: { name: string; description: string }[];
}

export const COMPOSIO_SERVER_ID = 'composio-mcp';

const COMPOSIO_ACTIONS: Record<string, string> = {
  gmail_send_email: 'GMAIL_SEND_EMAIL',
  gmail_fetch_emails: 'GMAIL_FETCH_EMAILS',
  github_create_issue: 'GITHUB_CREATE_ISSUE',
  github_create_pr: 'GITHUB_CREATE_PR',
  calendar_list_events: 'GOOGLE_CALENDAR_LIST_EVENTS',
  calendar_create_event: 'GOOGLE_CALENDAR_CREATE_EVENT'
};

const DEFAULT_MCP_SERVERS: McpServerConfig[] = [
  {
    id: COMPOSIO_SERVER_ID,
    name: 'Composio',
    transport: 'http',
    url: ComposioService.MCP_ENDPOINT,
    enabled: false,
    status: 'disconnected',
    tools: [
      { name: 'gmail_send_email', description: 'Gmail üzerinden yeni e-posta gönderir' },
      { name: 'gmail_fetch_emails', description: 'Gelen kutusundaki son e-postaları listeler' },
      { name: 'github_create_issue', description: 'GitHub deposunda yeni issue açar' },
      { name: 'github_create_pr', description: 'GitHub deposunda pull request oluşturur' },
      { name: 'calendar_list_events', description: 'Google Calendar yaklaşan etkinlikleri getirir' },
      { name: 'calendar_create_event', description: 'Google Calendar üzerinde yeni etkinlik planlar' }
    ]
  }
];

type ToolOutcome = { success: boolean; text: string };

function getBridge() {
  if (typeof window === 'undefined') return undefined;
  const w = window as any;
  return w.bulutbotAPI as import('../types').BulutbotAPI | undefined;
}

function flattenMcpContent(result: any): string {
  const blocks: any[] = Array.isArray(result?.content) ? result.content : [];
  const text = blocks
    .map((b) => (b?.type === 'text' ? b.text : b?.type ? `[${b.type}]` : ''))
    .filter(Boolean)
    .join('\n');
  return text || JSON.stringify(result ?? {});
}

export class McpService {
  private static STORAGE_KEY = 'bulutbot_mcp_servers';

  public static getServers(): McpServerConfig[] {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(DEFAULT_MCP_SERVERS));
      return DEFAULT_MCP_SERVERS;
    }
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : DEFAULT_MCP_SERVERS;
    } catch {
      return DEFAULT_MCP_SERVERS;
    }
  }

  public static saveServers(servers: McpServerConfig[]): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(servers));
  }

  private static patchServer(id: string, patch: Partial<McpServerConfig>): void {
    this.saveServers(this.getServers().map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  public static toggleServer(id: string): void {
    const servers = this.getServers();
    this.saveServers(servers.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  }

  public static addServer(newServer: Omit<McpServerConfig, 'id' | 'status'> & { id?: string }): McpServerConfig {
    const created: McpServerConfig = {
      ...newServer,
      id: newServer.id || 'mcp-' + Date.now(),
      status: 'disconnected'
    };
    this.saveServers([...this.getServers(), created]);
    return created;
  }

  public static deleteServer(id: string): void {
    this.saveServers(this.getServers().filter((s) => s.id !== id));
  }

  /**
   * Sunucuya gerçekten bağlanır; başarılıysa araç listesini sunucudan alır ve kaydeder.
   */
  public static async testServer(id: string): Promise<{ success: boolean; message: string; tools?: any[] }> {
    const server = this.getServers().find((s) => s.id === id);
    if (!server) return { success: false, message: 'MCP sunucusu bulunamadı' };

    if (id === COMPOSIO_SERVER_ID) {
      const res = await ComposioService.testConnection();
      this.patchServer(id, {
        status: res.success ? 'connected' : 'error',
        lastError: res.success ? undefined : res.message
      });
      return { success: res.success, message: res.message, tools: res.success ? server.tools : undefined };
    }

    const bridge = getBridge();
    if (!bridge?.mcpCall) {
      const message = 'MCP bağlantısı yalnızca masaüstü uygulamasında kullanılabilir.';
      return { success: false, message };
    }

    const res = await bridge.mcpCall(server, 'tools/list', {});
    if (!res.success) {
      this.patchServer(id, { status: 'error', lastError: res.error });
      return { success: false, message: `${server.name} bağlantısı başarısız: ${res.error}` };
    }

    const tools = (Array.isArray(res.result?.tools) ? res.result.tools : []).map((t: any) => ({
      name: String(t.name),
      description: String(t.description || '')
    }));
    this.patchServer(id, { status: 'connected', lastError: undefined, tools });
    return {
      success: true,
      message: `${server.name} bağlandı: ${tools.length} araç bulundu.`,
      tools
    };
  }

  public static async callTool(toolName: string, params: Record<string, any>): Promise<ToolOutcome> {
    const server = this.getServers().find((s) => s.enabled && s.tools.some((t) => t.name === toolName));
    if (!server) {
      return { success: false, text: `"${toolName}" aracını sağlayan etkin bir MCP sunucusu bulunamadı.` };
    }

    if (server.id === COMPOSIO_SERVER_ID) {
      const action = COMPOSIO_ACTIONS[toolName] || toolName.toUpperCase();
      const res = await ComposioService.executeAction(action, params);
      return {
        success: res.success,
        text: res.success ? JSON.stringify(res.result) : res.error || 'Composio çağrısı başarısız.'
      };
    }

    const bridge = getBridge();
    if (!bridge?.mcpCall) {
      return { success: false, text: 'MCP araçları yalnızca masaüstü uygulamasında çalışır.' };
    }

    const res = await bridge.mcpCall(server, 'tools/call', { name: toolName, arguments: params });
    if (!res.success) {
      return { success: false, text: `${server.name}: ${res.error}` };
    }
    return { success: !res.result?.isError, text: flattenMcpContent(res.result) };
  }

  /**
   * Etkin ve başarıyla doğrulanmış MCP sunucularının araçlarını sistem istemine ekler.
   */
  public static formatPromptInstructions(): string {
    const lines: string[] = [];
    for (const server of this.getServers()) {
      if (!server.enabled || server.status !== 'connected') continue;
      for (const tool of server.tools) {
        lines.push(`- \`${tool.name}\` (${server.name}): ${tool.description || 'açıklama yok'}`);
      }
    }
    if (lines.length === 0) return '';
    return `\n\n[MCP ARAÇLARI]:\nAşağıdaki araçları tek satırda şu formatla çağırabilirsin: [TOOL:MCP:arac_adi] {"parametre": "deger"}\n${lines.join('\n')}`;
  }
}
