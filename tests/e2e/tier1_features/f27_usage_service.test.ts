import { describe, it, expect, beforeEach } from 'vitest';
import { UsageService } from '../../../src/services/usageService';

describe('Feature 27 (Tier 1): UsageService (Token & Cost Analytics)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F27-01: estimateTokens approximates token counts and local providers cost 0', () => {
    expect(UsageService.estimateTokens('abcd')).toBe(1);
    expect(UsageService.estimateTokens('abcdefgh')).toBe(2);
    expect(UsageService.estimateCostUsd('ollama', 'llama3:latest', 10000, 5000)).toBe(0);
    expect(UsageService.estimateCostUsd('lmstudio', 'local-model', 10000, 5000)).toBe(0);
    expect(UsageService.estimateCostUsd('anthropic', 'claude-3-7-sonnet', 1000, 1000)).toBeGreaterThan(0);
  });

  it('TC-F27-02: recordUsage aggregates entries and getSummary returns totals', () => {
    UsageService.recordUsage({
      botId: 'b1',
      botName: 'Kod Uzmanı',
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      inputText: 'Merhaba dünya',
      outputText: 'Selam! Nasıl yardımcı olabilirim?'
    });

    UsageService.recordUsage({
      botId: 'b1',
      botName: 'Kod Uzmanı',
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      inputText: 'İkinci soru',
      outputText: 'İkinci cevap'
    });

    const summary = UsageService.getSummary();
    expect(summary.totalMessages).toBe(2);
    expect(summary.entries).toHaveLength(1);
    expect(summary.totalInputTokens).toBeGreaterThan(0);
    expect(summary.totalOutputTokens).toBeGreaterThan(0);

    UsageService.resetUsage();
    expect(UsageService.getSummary().totalMessages).toBe(0);
  });
});
