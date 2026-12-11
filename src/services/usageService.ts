import { ApiProvider, AgyUsageGroup } from '../types';

export interface UsageEntry {
  key: string; // `${botId}:${provider}:${model}`
  botId: string;
  botName: string;
  provider: ApiProvider;
  model: string;
  messagesCount: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  lastUsedAt: number;
}

const USAGE_STORAGE_KEY = 'bulutbot_usage_stats';
const AGY_DAILY_USAGE_KEY = 'bulutbot_agy_daily_usage';
const AGY_DAILY_LIMIT_KEY = 'bulutbot_agy_daily_limit';
const AGY_LIVE_QUOTA_KEY = 'bulutbot_agy_live_quota';
const DEFAULT_AGY_DAILY_LIMIT = 1_000_000;

export type EconomyLevel = 'normal' | 'saving' | 'critical';

export interface AgyBudgetStatus {
  date: string;
  usedTokens: number;
  dailyLimit: number;
  remainingTokens: number;
  remainingPercent: number;
  economyLevel: EconomyLevel;
}

export class UsageService {
  static estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.max(1, Math.ceil(text.length / 4));
  }

  static estimateCostUsd(
    provider: ApiProvider,
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    if (provider === 'ollama' || provider === 'lmstudio') return 0;
    const m = (model || '').toLowerCase();
    // 1M token başına yaklaşık referans fiyatlar (USD)
    let inPerM = 0.5;
    let outPerM = 1.5;

    if (provider === 'gemini') {
      if (m.includes('pro')) {
        inPerM = 1.25;
        outPerM = 5.0;
      } else {
        inPerM = 0.1;
        outPerM = 0.4;
      }
    } else if (provider === 'anthropic') {
      if (m.includes('opus')) {
        inPerM = 15.0;
        outPerM = 75.0;
      } else if (m.includes('haiku')) {
        inPerM = 0.8;
        outPerM = 4.0;
      } else {
        inPerM = 3.0;
        outPerM = 15.0;
      }
    } else if (provider === 'openai') {
      if (m.includes('mini')) {
        inPerM = 0.15;
        outPerM = 0.6;
      } else {
        inPerM = 2.5;
        outPerM = 10.0;
      }
    } else if (provider === 'groq') {
      inPerM = 0.59;
      outPerM = 0.79;
    }

    return (inputTokens / 1_000_000) * inPerM + (outputTokens / 1_000_000) * outPerM;
  }

  static getEntries(): UsageEntry[] {
    try {
      const raw = localStorage.getItem(USAGE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static getAgyDailyLimit(): number {
    try {
      const raw = localStorage.getItem(AGY_DAILY_LIMIT_KEY);
      const parsed = raw ? Number(raw) : NaN;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_AGY_DAILY_LIMIT;
    } catch {
      return DEFAULT_AGY_DAILY_LIMIT;
    }
  }

  static setAgyDailyLimit(limit: number): void {
    if (Number.isFinite(limit) && limit >= 10_000) {
      localStorage.setItem(AGY_DAILY_LIMIT_KEY, String(Math.round(limit)));
    }
  }

  static setAgyLiveQuota(groups: AgyUsageGroup[]): void {
    try {
      localStorage.setItem(AGY_LIVE_QUOTA_KEY, JSON.stringify({ updatedAt: Date.now(), groups }));
    } catch {
      // Depolama doluysa yoksay
    }
  }

  static getAgyLiveQuota(): AgyUsageGroup[] {
    try {
      const raw = localStorage.getItem(AGY_LIVE_QUOTA_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.groups) ? parsed.groups : [];
    } catch {
      return [];
    }
  }

  static getAgyBudgetStatus(): AgyBudgetStatus {
    const today = new Date().toISOString().slice(0, 10);
    const dailyLimit = this.getAgyDailyLimit();
    let usedTokens = 0;

    try {
      const raw = localStorage.getItem(AGY_DAILY_USAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.date === today && typeof parsed.usedTokens === 'number') {
          usedTokens = parsed.usedTokens;
        }
      }
    } catch {
      usedTokens = 0;
    }

    const remainingTokens = Math.max(0, dailyLimit - usedTokens);
    let remainingPercent = Math.max(0, Math.min(100, Math.round((remainingTokens / dailyLimit) * 100)));

    // Gerçek agy /usage kotası varsa en düşük aktif pencere yüzdesini baz al
    const liveGroups = this.getAgyLiveQuota();
    if (liveGroups.length > 0) {
      const fractions = liveGroups
        .flatMap((g) => g.buckets || [])
        .map((b) => b.remaining_fraction)
        .filter((f) => typeof f === 'number' && Number.isFinite(f));
      if (fractions.length > 0) {
        remainingPercent = Math.max(0, Math.min(100, Math.round(Math.min(...fractions) * 100)));
      }
    }

    const economyLevel: EconomyLevel =
      remainingPercent <= 15 ? 'critical' : remainingPercent <= 40 ? 'saving' : 'normal';

    return {
      date: today,
      usedTokens,
      dailyLimit,
      remainingTokens,
      remainingPercent,
      economyLevel
    };
  }

  private static addAgyDailyTokens(tokens: number): void {
    if (!tokens || tokens <= 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const current = this.getAgyBudgetStatus();
    const nextUsed = (current.date === today ? current.usedTokens : 0) + tokens;
    try {
      localStorage.setItem(AGY_DAILY_USAGE_KEY, JSON.stringify({ date: today, usedTokens: nextUsed }));
    } catch {
      // Depolama doluysa yoksay
    }
  }

  static recordUsage(params: {
    botId: string;
    botName: string;
    provider: ApiProvider;
    model: string;
    inputText: string;
    outputText: string;
    actualInputTokens?: number;
    actualOutputTokens?: number;
  }): UsageEntry {
    const inputTokens = typeof params.actualInputTokens === 'number' && params.actualInputTokens > 0
      ? params.actualInputTokens
      : this.estimateTokens(params.inputText);
    const outputTokens = typeof params.actualOutputTokens === 'number' && params.actualOutputTokens > 0
      ? params.actualOutputTokens
      : this.estimateTokens(params.outputText);

    if (params.provider === 'agy') {
      this.addAgyDailyTokens(inputTokens + outputTokens);
    }
    const cost = this.estimateCostUsd(params.provider, params.model, inputTokens, outputTokens);
    const key = `${params.botId}:${params.provider}:${params.model || 'default'}`;

    const entries = this.getEntries();
    const existing = entries.find((e) => e.key === key);

    if (existing) {
      existing.botName = params.botName;
      existing.messagesCount += 1;
      existing.inputTokens += inputTokens;
      existing.outputTokens += outputTokens;
      existing.estimatedCostUsd += cost;
      existing.lastUsedAt = Date.now();
      localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(entries));
      return existing;
    }

    const created: UsageEntry = {
      key,
      botId: params.botId,
      botName: params.botName,
      provider: params.provider,
      model: params.model || 'default',
      messagesCount: 1,
      inputTokens,
      outputTokens,
      estimatedCostUsd: cost,
      lastUsedAt: Date.now()
    };
    entries.unshift(created);
    localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(entries));
    return created;
  }

  static getSummary() {
    const entries = this.getEntries();
    return {
      entries,
      totalMessages: entries.reduce((acc, e) => acc + e.messagesCount, 0),
      totalInputTokens: entries.reduce((acc, e) => acc + e.inputTokens, 0),
      totalOutputTokens: entries.reduce((acc, e) => acc + e.outputTokens, 0),
      totalCostUsd: entries.reduce((acc, e) => acc + e.estimatedCostUsd, 0)
    };
  }

  static resetUsage(): void {
    localStorage.removeItem(USAGE_STORAGE_KEY);
  }
}
