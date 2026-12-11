import { BotMemoryItem } from '../types';

export class MemoryService {
  private static STORAGE_KEY = 'bulutbot_bot_memories';

  public static getMemories(botId?: string): BotMemoryItem[] {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (!raw) return [];
    try {
      const items: BotMemoryItem[] = JSON.parse(raw);
      if (!Array.isArray(items)) return [];
      if (botId) {
        return items.filter((m) => m.botId === botId || m.botId === 'global');
      }
      return items;
    } catch {
      return [];
    }
  }

  public static saveMemory(
    item: Omit<BotMemoryItem, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
  ): BotMemoryItem {
    const memories = this.getMemories();
    const existingIndex = memories.findIndex(
      (m) => m.botId === item.botId && m.key.toLowerCase() === item.key.toLowerCase()
    );

    const memoryItem: BotMemoryItem = {
      id: item.id || 'mem-' + Date.now() + '-' + Math.random().toString(36).substring(7),
      botId: item.botId,
      key: item.key.trim(),
      content: item.content.trim(),
      category: item.category || 'fact',
      timestamp: item.timestamp || Date.now()
    };

    let updated: BotMemoryItem[];
    if (existingIndex >= 0) {
      updated = [...memories];
      updated[existingIndex] = memoryItem;
    } else {
      updated = [memoryItem, ...memories];
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(updated));
    }
    return memoryItem;
  }

  public static deleteMemory(id: string): void {
    const memories = this.getMemories();
    const filtered = memories.filter((m) => m.id !== id);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
    }
  }

  public static clearMemories(botId?: string): void {
    if (typeof localStorage === 'undefined') return;
    if (!botId) {
      localStorage.removeItem(this.STORAGE_KEY);
      return;
    }
    const memories = this.getMemories();
    const remaining = memories.filter((m) => m.botId !== botId);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(remaining));
  }

  private static normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c');
  }

  public static searchMemories(query: string, botId?: string): BotMemoryItem[] {
    const memories = this.getMemories(botId);
    if (!query || !query.trim()) return memories.slice(0, 10);

    const normQuery = this.normalize(query);
    const tokens = normQuery
      .split(/[\s,.;:!?]+/)
      .filter((t) => t.length > 2);

    if (tokens.length === 0) return memories.slice(0, 5);

    const scored = memories
      .map((mem) => {
        let score = 0;
        const keyNorm = this.normalize(mem.key);
        const contentNorm = this.normalize(mem.content);
        for (const token of tokens) {
          if (keyNorm.includes(token)) score += 3;
          if (contentNorm.includes(token)) score += 1;
        }
        return { mem, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.mem);

    return scored.length > 0 ? scored : memories.slice(0, 3);
  }

  public static formatMemoryPrompt(botId?: string, query?: string): string {
    const relevant = this.searchMemories(query || '', botId);
    if (relevant.length === 0) return '';

    const lines = relevant.slice(0, 6).map((m) => `- [${m.category.toUpperCase()}] ${m.key}: ${m.content}`);
    return `[BOT UZUN SÜRELİ HAFIZASI & HATIRLANAN BİLGİLER]:
Aşağıdaki bilgiler önceki konuşmalardan öğrenilmiş ve belleğe işlenmiştir:
${lines.join('\n')}
Gerektiğinde bu bilgileri bağlam olarak dikkate al.`;
  }

  public static detectAndStoreMemories(botId: string, text: string): BotMemoryItem[] {
    if (!text) return [];
    const matches = Array.from(text.matchAll(/\[TOOL:REMEMBER\][ \t]*(\{.*\})/g));
    const stored: BotMemoryItem[] = [];

    for (const match of matches) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed.key && parsed.content) {
          const item = this.saveMemory({
            botId,
            key: parsed.key,
            content: parsed.content,
            category: parsed.category || 'fact'
          });
          stored.push(item);
        }
      } catch {
        // Geçersiz JSON: kayıt atlanır
      }
    }
    return stored;
  }
}
