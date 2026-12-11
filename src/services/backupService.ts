import { Message } from '../types';

export interface BulutBotBackup {
  app: 'BulutBot';
  version: number;
  exportedAt: string;
  data: {
    bots: any[];
    conversations: any[];
    messages: Record<string, any[]>;
    memories: any[];
    scheduledTasks: any[];
    customTools?: any[];
    knowledgeDocs?: any[];
  };
}

const BACKUP_KEYS = {
  bots: 'bulutbot_bots',
  conversations: 'bulutbot_conversations',
  messages: 'bulutbot_messages',
  memories: 'bulutbot_bot_memories',
  scheduledTasks: 'bulutbot_scheduled_tasks',
  customTools: 'bulutbot_custom_tools',
  knowledgeDocs: 'bulutbot_knowledge_docs'
} as const;

function readJson(key: string, fallback: any) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export class BackupService {
  /**
   * API anahtarları hariç tüm bot, sohbet, mesaj, hafıza ve görev verilerini JSON string olarak dışa aktarır.
   */
  static exportFullBackupJson(): string {
    const backup: BulutBotBackup = {
      app: 'BulutBot',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        bots: readJson(BACKUP_KEYS.bots, []),
        conversations: readJson(BACKUP_KEYS.conversations, []),
        messages: readJson(BACKUP_KEYS.messages, {}),
        memories: readJson(BACKUP_KEYS.memories, []),
        scheduledTasks: readJson(BACKUP_KEYS.scheduledTasks, []),
        customTools: readJson(BACKUP_KEYS.customTools, []),
        knowledgeDocs: readJson(BACKUP_KEYS.knowledgeDocs, [])
      }
    };
    return JSON.stringify(backup, null, 2);
  }

  /**
   * JSON yedek dosyasını doğrular ve localStorage'a geri yükler.
   */
  static importFullBackupJson(rawJson: string): { success: boolean; counts?: { bots: number; conversations: number }; error?: string } {
    try {
      const parsed = JSON.parse(rawJson) as Partial<BulutBotBackup>;
      if (!parsed || parsed.app !== 'BulutBot' || !parsed.data || !Array.isArray(parsed.data.bots)) {
        return { success: false, error: 'Geçersiz BulutBot yedek dosyası formatı.' };
      }

      const d = parsed.data;
      localStorage.setItem(BACKUP_KEYS.bots, JSON.stringify(d.bots || []));
      localStorage.setItem(BACKUP_KEYS.conversations, JSON.stringify(d.conversations || []));
      localStorage.setItem(BACKUP_KEYS.messages, JSON.stringify(d.messages || {}));
      localStorage.setItem(BACKUP_KEYS.memories, JSON.stringify(d.memories || []));
      localStorage.setItem(BACKUP_KEYS.scheduledTasks, JSON.stringify(d.scheduledTasks || []));
      if (Array.isArray(d.customTools)) {
        localStorage.setItem(BACKUP_KEYS.customTools, JSON.stringify(d.customTools));
      }
      if (Array.isArray(d.knowledgeDocs)) {
        localStorage.setItem(BACKUP_KEYS.knowledgeDocs, JSON.stringify(d.knowledgeDocs));
      }

      return {
        success: true,
        counts: {
          bots: (d.bots || []).length,
          conversations: (d.conversations || []).length
        }
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'JSON ayrıştırma hatası.' };
    }
  }

  /**
   * Tek bir sohbeti okunabilir Markdown metnine dönüştürür.
   */
  static exportConversationMarkdown(title: string, messages: Message[]): string {
    const lines: string[] = [
      `# ${title || 'BulutBot Sohbeti'}`,
      `> Dışa Aktarım: ${new Date().toLocaleString()}`,
      ''
    ];
    for (const m of messages) {
      const time = new Date(m.timestamp).toLocaleTimeString();
      lines.push(`### ${m.senderName} (${time})`);
      lines.push('');
      lines.push(m.content || '');
      lines.push('');
    }
    return lines.join('\n');
  }

  static downloadTextFile(filename: string, content: string, mimeType = 'application/json'): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
