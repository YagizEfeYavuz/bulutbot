import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryService } from '../../../src/services/memoryService';
import { OrchestratorService } from '../../../src/services/orchestratorService';
import { Bot } from '../../../src/types';

describe('Feature 20 (Tier 1): Autonomous Orchestrator & Persistent Memory Layer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F20-01: MemoryService saves, searches and retrieves bot memories', () => {
    const botId = 'bot-analyst';

    MemoryService.saveMemory({
      botId,
      key: 'veritabani_tipi',
      content: 'PostgreSQL 16 kullanılıyor',
      category: 'fact'
    });

    MemoryService.saveMemory({
      botId,
      key: 'kod_stili',
      content: 'TypeScript ve Tailwind CSS tercih ediliyor',
      category: 'preference'
    });

    const memories = MemoryService.getMemories(botId);
    expect(memories.length).toBe(2);

    const searchRes = MemoryService.searchMemories('PostgreSQL', botId);
    expect(searchRes.length).toBeGreaterThan(0);
    expect(searchRes[0].key).toBe('veritabani_tipi');

    const promptText = MemoryService.formatMemoryPrompt(botId, 'Hangi veritabanı kurulacak?');
    expect(promptText).toContain('PostgreSQL 16');
    expect(promptText).toContain('BOT UZUN SÜRELİ HAFIZASI');
  });

  it('TC-F20-02: MemoryService extracts and stores memories from bot tool tags', () => {
    const botId = 'bot-coder';
    const sampleOutput = `Projeyi inceledim. [TOOL:REMEMBER] {"key": "dil", "content": "Rust", "category": "preference"} Sistemi optimize edeceğim.`;

    const stored = MemoryService.detectAndStoreMemories(botId, sampleOutput);
    expect(stored.length).toBe(1);
    expect(stored[0].key).toBe('dil');
    expect(stored[0].content).toBe('Rust');

    const memories = MemoryService.getMemories(botId);
    expect(memories.some((m) => m.key === 'dil' && m.content === 'Rust')).toBe(true);
  });

  it('TC-F20-03: OrchestratorService decomposes complex goal based on specialized bot roles', () => {
    const mockBots: Bot[] = [
      {
        id: 'bot-lead',
        name: 'Şef Bot',
        role: 'Proje Yöneticisi',
        systemPrompt: '',
        avatarShape: 'circle',
        avatarColor: 'blue',
        modelId: 'gemini-3.8-flash'
      },
      {
        id: 'bot-dev',
        name: 'Kodcu Bot',
        role: 'Kıdemli Yazılım Geliştirici',
        systemPrompt: '',
        avatarShape: 'squircle',
        avatarColor: 'green',
        modelId: 'gemini-3.8-flash'
      },
      {
        id: 'bot-qa',
        name: 'Test Bot',
        role: 'Güvenlik ve Test Uzmanı',
        systemPrompt: '',
        avatarShape: 'shield',
        avatarColor: 'red',
        modelId: 'gemini-3.8-flash'
      }
    ];

    const plan = OrchestratorService.decomposeTask('REST API ve E2E testlerini tamamla', mockBots);
    expect(plan.subTasks.length).toBe(3);

    // Dev bot checks
    const devTask = plan.subTasks.find((t) => t.assignedBotId === 'bot-dev');
    expect(devTask?.title).toContain('Teknik Çözüm ve Kodlama');

    // QA bot checks
    const qaTask = plan.subTasks.find((t) => t.assignedBotId === 'bot-qa');
    expect(qaTask?.title).toContain('Doğrulama ve Güvenlik Denetimi');

    // Lead bot checks
    const leadTask = plan.subTasks.find((t) => t.assignedBotId === 'bot-lead');
    expect(leadTask?.title).toContain('İş Akışı ve Strateji Yönetimi');

    // Format markdown
    const md = OrchestratorService.formatPlanMarkdown(plan);
    expect(md).toContain('Çoklu Ajan Görev Dağıtım Planı');
    expect(md).toContain('Kodcu Bot');
    expect(md).toContain('Test Bot');

    // Coordinated prompt
    const turnPrompt = OrchestratorService.generateCoordinatedPrompt(plan, mockBots[1], 1);
    expect(turnPrompt).toContain('ORKESTRASYON GÖREV ATAMASI');
    expect(turnPrompt).toContain(devTask?.title);
  });
});
