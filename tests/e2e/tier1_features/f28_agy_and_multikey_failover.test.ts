import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrchestratorService } from '../../../src/services/orchestratorService';
import { ApiService } from '../../../src/services/apiService';
import { UsageService } from '../../../src/services/usageService';
import { ApiKeyConfig, Bot } from '../../../src/types';

describe('Feature 28 (Tier 1): Ordered @mention, Multi-Key Failover & Agy CLI Bridge', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    ApiService.resetKeyCooldowns();
  });

  it('TC-F28-01: extractMentionedBotsInOrder preserves exact mention order from user prompt', () => {
    const botA: Bot = {
      id: 'b1',
      name: 'Alpha',
      role: 'Mimari',
      systemPrompt: '',
      avatarShape: 'circle',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };
    const botB: Bot = {
      id: 'b2',
      name: 'Beta',
      role: 'Kodlama',
      systemPrompt: '',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-4-hydrogen-medium'
    };

    const ordered = OrchestratorService.extractMentionedBotsInOrder(
      '@Beta şunu yap ardından @Alpha ya planı söyle konuşun ve kodlayın',
      [botA, botB]
    );

    expect(ordered.map((b) => b.name)).toEqual(['Beta', 'Alpha']);
  });

  it('TC-F28-02: callProviderWithFailover switches to backup key on 429 rate limit', async () => {
    const primary: ApiKeyConfig = {
      id: 'k1',
      name: 'Primary',
      provider: 'gemini',
      key: 'key-1',
      createdAt: 1
    };
    const backup: ApiKeyConfig = {
      id: 'k2',
      name: 'Backup',
      provider: 'gemini',
      key: 'key-2',
      createdAt: 2
    };

    const spy = vi
      .spyOn(ApiService, 'callProvider')
      .mockRejectedValueOnce(new Error('429 Resource Exhausted'))
      .mockResolvedValueOnce({ text: 'Backup key worked', toolCalls: [] });

    const res = await ApiService.callProviderWithFailover(
      primary,
      [primary, backup],
      'gemini-3.8-flash',
      'sys',
      [],
      'hello'
    );

    expect(spy).toHaveBeenCalledTimes(2);
    expect(res.usedKeyId).toBe('k2');
    expect(res.text).toBe('Backup key worked');
  });

  it('TC-F28-04: callProviderWithFailover falls back across 4 Gemini keys on any error and prioritizes healthy keys', async () => {
    const keys: ApiKeyConfig[] = [
      { id: 'g1', name: 'G1', provider: 'gemini', key: 'k1', createdAt: 1 },
      { id: 'g2', name: 'G2', provider: 'gemini', key: 'k2', createdAt: 2 },
      { id: 'g3', name: 'G3', provider: 'gemini', key: 'k3', createdAt: 3 },
      { id: 'g4', name: 'G4', provider: 'gemini', key: 'k4', createdAt: 4 }
    ];

    const spy = vi
      .spyOn(ApiService, 'callProvider')
      .mockRejectedValueOnce(new Error('401 API_KEY_INVALID'))
      .mockRejectedValueOnce(new Error('429 Quota exceeded'))
      .mockRejectedValueOnce(new Error('500 Internal Server Error'))
      .mockResolvedValueOnce({ text: 'Key 4 succeeded', toolCalls: [] })
      .mockResolvedValueOnce({ text: 'Key 4 direct on next call', toolCalls: [] });

    const res1 = await ApiService.callProviderWithFailover(keys[0], keys, 'gemini-3.8-flash', 'sys', [], 'msg1');
    expect(res1.usedKeyId).toBe('g4');
    expect(res1.text).toBe('Key 4 succeeded');
    expect(spy).toHaveBeenCalledTimes(4);

    // İkinci çağrıda hata veren g1/g2/g3 cooldown'da olduğu için doğrudan sağlıklı g4 denenir
    const res2 = await ApiService.callProviderWithFailover(keys[0], keys, 'gemini-3.8-flash', 'sys', [], 'msg2');
    expect(res2.usedKeyId).toBe('g4');
    expect(spy).toHaveBeenCalledTimes(5);
  });

  it('TC-F28-05: selectRelevantBotsForTask picks matching specialists without @mention in 3+ bot groups', () => {
    const devBot: Bot = { id: 'b1', name: 'KodBot', role: 'Yazılım Geliştirici', systemPrompt: '', avatarShape: 'circle', avatarColor: 'blue', modelId: 'm' };
    const uiBot: Bot = { id: 'b2', name: 'TasarımBot', role: 'UI/UX Tasarımcı', systemPrompt: '', avatarShape: 'circle', avatarColor: 'pink', modelId: 'm' };
    const qaBot: Bot = { id: 'b3', name: 'TestBot', role: 'QA Güvenlik Uzmanı', systemPrompt: '', avatarShape: 'circle', avatarColor: 'green', modelId: 'm' };

    const picked = OrchestratorService.selectRelevantBotsForTask('API içindeki TypeScript bug hatasını düzelt', [uiBot, qaBot, devBot]);
    expect(picked[0].id).toBe('b1');
    expect(picked.length).toBeLessThanOrEqual(2);
  });

  it('TC-F28-06: UsageService tracks agy daily usage and triggers saving/critical economy levels', () => {
    localStorage.clear();
    UsageService.setAgyDailyLimit(100_000);
    expect(UsageService.getAgyBudgetStatus().economyLevel).toBe('normal');

    UsageService.recordUsage({
      botId: 'b1',
      botName: 'AgyBot',
      provider: 'agy',
      model: 'gemini-4-hydrogen-medium',
      inputText: 'x',
      outputText: 'y',
      actualInputTokens: 60_000,
      actualOutputTokens: 10_000
    });
    expect(UsageService.getAgyBudgetStatus().economyLevel).toBe('saving');

    UsageService.recordUsage({
      botId: 'b1',
      botName: 'AgyBot',
      provider: 'agy',
      model: 'gemini-4-hydrogen-medium',
      inputText: 'x',
      outputText: 'y',
      actualInputTokens: 20_000,
      actualOutputTokens: 0
    });
    expect(UsageService.getAgyBudgetStatus().economyLevel).toBe('critical');
  });

  it('TC-F28-07: getEffortOptionsForModel returns Default/Thinking for Nvidia Nemotron and low-max for Gemini', () => {
    const nemotronOpts = ApiService.getEffortOptionsForModel('nvidia/llama-3.3-nemotron-super-49b-v1.5', 'nvidia');
    expect(nemotronOpts.map((o) => o.label)).toEqual(['Default', 'Thinking']);

    const geminiOpts = ApiService.getEffortOptionsForModel('gemini-3.8-flash-medium', 'agy');
    expect(geminiOpts.map((o) => o.id)).toEqual(['low', 'medium', 'high', 'xhigh', 'max']);
  });

  it('TC-F28-08: extractMentionedBotsInOrder handles prefix names and selectBestPlannerForTopic picks planner', () => {
    const botShort: Bot = { id: 'b1', name: 'Kod', role: 'Genel', systemPrompt: '', avatarShape: 'circle', avatarColor: 'blue', modelId: 'm' };
    const botLong: Bot = { id: 'b2', name: 'Kod Yazıcı', role: 'Yazılım Geliştirici', systemPrompt: '', avatarShape: 'circle', avatarColor: 'green', modelId: 'm' };
    const botPlanner: Bot = { id: 'b3', name: 'Kod planlayıcı', role: 'Mimari ve Planlama', systemPrompt: 'Mimari plan yapar', avatarShape: 'circle', avatarColor: 'purple', modelId: 'm' };

    const mentioned = OrchestratorService.extractMentionedBotsInOrder('@Kod Yazıcı bunu yap', [botShort, botLong, botPlanner]);
    expect(mentioned.map((b) => b.id)).toEqual(['b2']);

    const bestPlanner = OrchestratorService.selectBestPlannerForTopic('Mimari ve video planı oluştur', [botShort, botLong, botPlanner], new Set(['b2']));
    expect(bestPlanner?.id).toBe('b3');
  });

  it('TC-F28-03: callAgy forwards model, effort, cwd and conversationId to Electron bridge', async () => {
    const agyRunTurn = vi.fn().mockResolvedValue({
      success: true,
      conversationId: 'conv-agy-123',
      response: 'Plan hazırlandı.'
    });

    (window as any).bulutbotAPI = {
      agyRunTurn
    };

    const res = await ApiService.callAgy({
      prompt: 'Kodu incele',
      cwd: '/tmp/proje',
      model: 'gemini-3.8-flash-medium',
      effort: 'medium',
      conversationId: 'conv-agy-100',
      fullAccess: true
    });

    expect(agyRunTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        cwd: '/tmp/proje',
        model: 'gemini-3.8-flash-medium',
        effort: 'medium',
        conversationId: 'conv-agy-100',
        fullAccess: true
      })
    );
    expect(res.conversationId).toBe('conv-agy-123');
    expect(res.text).toBe('Plan hazırlandı.');

    delete (window as any).bulutbotAPI;
  });
});
