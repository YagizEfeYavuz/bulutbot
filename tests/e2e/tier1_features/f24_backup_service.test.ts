import { describe, it, expect, beforeEach } from 'vitest';
import { BackupService } from '../../../src/services/backupService';
import { MemoryService } from '../../../src/services/memoryService';

describe('Feature 24 (Tier 1): BackupService (Export & Import)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F24-01: exportFullBackupJson exports bots, conversations, messages without API keys', () => {
    localStorage.setItem('bulutbot_bots', JSON.stringify([{ id: 'b1', name: 'Asistan' }]));
    localStorage.setItem('bulutbot_conversations', JSON.stringify([{ id: 'c1', title: 'Sohbet' }]));
    localStorage.setItem('bulutbot_api_keys', JSON.stringify([{ id: 'k1', key: 'SECRET_KEY' }]));

    const json = BackupService.exportFullBackupJson();
    expect(json).not.toContain('SECRET_KEY');
    const parsed = JSON.parse(json);
    expect(parsed.app).toBe('BulutBot');
    expect(parsed.data.bots).toHaveLength(1);
    expect(parsed.data.conversations).toHaveLength(1);
  });

  it('TC-F24-02: importFullBackupJson restores valid backup and rejects invalid payload', () => {
    const valid = JSON.stringify({
      app: 'BulutBot',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        bots: [{ id: 'b2', name: 'YedekBot' }],
        conversations: [{ id: 'c2', title: 'Geri Yüklenen' }],
        messages: { c2: [] },
        memories: [],
        scheduledTasks: []
      }
    });

    const ok = BackupService.importFullBackupJson(valid);
    expect(ok.success).toBe(true);
    expect(ok.counts).toEqual({ bots: 1, conversations: 1 });
    expect(JSON.parse(localStorage.getItem('bulutbot_bots') || '[]')[0].name).toBe('YedekBot');

    const bad = BackupService.importFullBackupJson('{"app":"Other"}');
    expect(bad.success).toBe(false);
  });

  it('TC-F24-03: exportConversationMarkdown formats messages cleanly', () => {
    const md = BackupService.exportConversationMarkdown('Test Sohbeti', [
      {
        id: 'm1',
        conversationId: 'c1',
        senderId: 'user',
        senderName: 'Yağız',
        senderAvatar: { shape: 'circle', color: 'blue' },
        content: 'Merhaba',
        timestamp: Date.now()
      }
    ]);
    expect(md).toContain('# Test Sohbeti');
    expect(md).toContain('### Yağız');
    expect(md).toContain('Merhaba');
  });

  it('TC-F24-04: bot memories survive an export -> wipe -> import round trip (regression: wrong storage key)', () => {
    MemoryService.saveMemory({ botId: 'b1', key: 'dil', content: 'Kullanıcı Türkçe konuşur', category: 'fact' });
    expect(MemoryService.getMemories('b1')).toHaveLength(1);

    const json = BackupService.exportFullBackupJson();
    expect(JSON.parse(json).data.memories).toHaveLength(1);

    localStorage.clear();
    expect(MemoryService.getMemories('b1')).toHaveLength(0);

    const res = BackupService.importFullBackupJson(json.replace('"bots": []', '"bots": [{"id":"b1","name":"X"}]'));
    expect(res.success).toBe(true);
    const restored = MemoryService.getMemories('b1');
    expect(restored).toHaveLength(1);
    expect(restored[0].content).toBe('Kullanıcı Türkçe konuşur');
  });
});
