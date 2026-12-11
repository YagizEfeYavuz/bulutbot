// Composio Resmi MCP ve API Entegrasyon Servisi

export interface ComposioToolkit {
  id: string;
  name: string;
  description: string;
  icon: string;
  tools: string[];
  enabled: boolean;
}

export const AVAILABLE_COMPOSIO_TOOLKITS: ComposioToolkit[] = [
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'E-postaları listeleme, okuma ve doğrudan gönderme',
    icon: 'Mail',
    tools: ['GMAIL_FETCH_EMAILS', 'GMAIL_SEND_EMAIL', 'GMAIL_SEARCH_EMAILS'],
    enabled: true
  },
  {
    id: 'github',
    name: 'GitHub',
    description: 'Depo yönetimi, issue oluşturma, PR açma ve inceleme',
    icon: 'GitPullRequest',
    tools: ['GITHUB_CREATE_ISSUE', 'GITHUB_GET_REPOSITORIES', 'GITHUB_CREATE_PR'],
    enabled: true
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    description: 'Toplantı ve etkinlik planlama, takvim görüntüleme',
    icon: 'Calendar',
    tools: ['GOOGLE_CALENDAR_LIST_EVENTS', 'GOOGLE_CALENDAR_CREATE_EVENT'],
    enabled: true
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Kanallara ve kişilere mesaj iletme, bildirim gönderme',
    icon: 'MessageSquare',
    tools: ['SLACK_SEND_MESSAGE', 'SLACK_LIST_CHANNELS'],
    enabled: false
  },
  {
    id: 'linear',
    name: 'Linear',
    description: 'Yazılım görevleri, backlog ve sprint takibi',
    icon: 'CheckSquare',
    tools: ['LINEAR_CREATE_ISSUE', 'LINEAR_LIST_ISSUES'],
    enabled: false
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Notlar, dokümantasyon ve veri tabanı sayfaları',
    icon: 'FileText',
    tools: ['NOTION_CREATE_PAGE', 'NOTION_SEARCH'],
    enabled: false
  }
];

export class ComposioService {
  private static API_KEY_STORAGE = 'bulutbot_composio_key';
  private static TOOLKITS_STORAGE = 'bulutbot_composio_toolkits';
  public static MCP_ENDPOINT = 'https://connect.composio.dev/mcp';

  public static getApiKey(): string {
    return localStorage.getItem(this.API_KEY_STORAGE) || '';
  }

  public static setApiKey(key: string): void {
    localStorage.setItem(this.API_KEY_STORAGE, key.trim());
  }

  public static getToolkits(): ComposioToolkit[] {
    const saved = localStorage.getItem(this.TOOLKITS_STORAGE);
    if (!saved) return AVAILABLE_COMPOSIO_TOOLKITS;
    try {
      const parsed = JSON.parse(saved);
      return AVAILABLE_COMPOSIO_TOOLKITS.map((tk) => {
        const found = parsed.find((p: any) => p.id === tk.id);
        return found ? { ...tk, enabled: found.enabled } : tk;
      });
    } catch {
      return AVAILABLE_COMPOSIO_TOOLKITS;
    }
  }

  public static toggleToolkit(id: string): void {
    const list = this.getToolkits();
    const updated = list.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t));
    localStorage.setItem(this.TOOLKITS_STORAGE, JSON.stringify(updated));
  }

  public static async testConnection(apiKey?: string): Promise<{
    success: boolean;
    message: string;
    connectedApps?: string[];
  }> {
    const key = (apiKey || this.getApiKey()).trim();
    if (!key) {
      return {
        success: false,
        message: 'Lütfen geçerli bir Composio API anahtarı girin (app.composio.dev üzerinden temin edilebilir).'
      };
    }

    try {
      const res = await fetch('https://backend.composio.dev/api/v1/client/auth', {
        method: 'GET',
        headers: { 'x-api-key': key }
      });

      if (res.ok) {
        return { success: true, message: 'Composio API anahtarı doğrulandı.' };
      }
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Composio API anahtarı reddedildi. Anahtarınızı kontrol edin.' };
      }
      return {
        success: false,
        message: `Composio sunucusu beklenmeyen yanıt verdi: ${res.statusText || 'hata'} (${res.status}).`
      };
    } catch (e: any) {
      return {
        success: false,
        message: 'Composio sunucusuna ulaşılamadı: ' + (e?.message || 'Bilinmeyen hata')
      };
    }
  }

  public static async executeAction(
    action: string,
    params: Record<string, any>
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        success: false,
        error: 'Composio API anahtarı girilmemiş. Lütfen Ayarlar > Composio menüsünden ekleyin.'
      };
    }

    try {
      const response = await fetch('https://backend.composio.dev/api/v1/actions/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey
        },
        body: JSON.stringify({ action, params })
      });

      if (response.ok) {
        return { success: true, result: await response.json() };
      }

      const detail = (await response.text().catch(() => '')).slice(0, 200);
      return {
        success: false,
        error: `Composio (${action}) başarısız: HTTP ${response.status}${detail ? ` - ${detail}` : ''}`
      };
    } catch (err: any) {
      return {
        success: false,
        error: `Composio (${action}) çağrılamadı: ${err?.message || 'ağ hatası'}`
      };
    }
  }
}
