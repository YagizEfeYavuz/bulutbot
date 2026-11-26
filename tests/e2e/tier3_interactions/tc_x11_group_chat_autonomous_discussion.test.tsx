import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useFareStore } from '../../../src/store/useFareStore';
import { mockStorage } from '../harness/mockStorage';
import { ApiService } from '../../../src/services/apiService';
import { Bot, ApiKeyConfig, Conversation } from '../../../src/types';

describe('Tier 3 Interaction TC-X11: Group Chat Autonomous Multi-Bot Discussion', () => {
  beforeEach(() => {
    mockStorage.clear();
    vi.restoreAllMocks();
  });

  it('TC-X11-01: When no @ mention is used in group chat, all participant bots discuss sequentially', async () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'Mimar Bot',
      role: 'Sistem Mimarı',
      systemPrompt: 'Mimari plan yap.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const bot2: Bot = {
      id: 'bot-2',
      name: 'Kodlama Botu',
      role: 'Yazılım Geliştirici',
      systemPrompt: 'Kod yaz ve geliştir.',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-3.8-flash'
    };

    const apiKey: ApiKeyConfig = {
      id: 'key-gemini',
      name: 'Gemini Key',
      provider: 'gemini',
      key: 'mock-gemini-key',
      createdAt: Date.now()
    };

    const groupConv: Conversation = {
      id: 'group-task-1',
      title: 'Yazılım Ekip Odası',
      isGroup: true,
      participantBotIds: ['bot-1', 'bot-2'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      farebot_bots: [bot1, bot2],
      farebot_api_keys: [apiKey],
      farebot_conversations: [groupConv]
    });

    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (key, model, systemInstruction, history, prompt) => {
        if (systemInstruction.includes('Mimar Bot')) {
          return {
            text: 'Mimar Bot: Mikroservis mimarisi kullanmayı öneriyorum.'
          };
        }
        if (systemInstruction.includes('Kodlama Botu')) {
          return {
            text: 'Kodlama Botu: Mimarın önerisine katılıyorum, TypeScript ve Node.js ile servisleri yazabiliriz.'
          };
        }
        return { text: 'Genel bot yanıtı.' };
      }
    );

    const { result } = renderHook(() => useFareStore());

    act(() => {
      result.current.setActiveConversationId('group-task-1');
    });

    // Kullanıcı @ işareti kullanmadan genel bir talep gönderiyor
    await act(async () => {
      await result.current.sendMessage('Yeni projemiz için hangi mimariyi seçmeliyiz?');
    });

    // 1. ApiService.callGemini her iki bot için de (2 kez) çağrılmalı
    expect(callGeminiSpy).toHaveBeenCalledTimes(2);

    // 2. İkinci bot çağrılırken, birinci botun cevabı geçmişte yer almalı
    const secondCallHistory = callGeminiSpy.mock.calls[1][3]; // 4. parametre history
    const bot1ResponseInHistory = secondCallHistory.some(
      (h) => h.content.includes('Mikroservis mimarisi') && h.content.includes('Mimar Bot')
    );
    expect(bot1ResponseInHistory).toBe(true);

    // 3. Mesaj listesinde kullanıcı mesajı + her iki botun da yanıtı yer almalı
    const convMsgs = result.current.messages;
    expect(convMsgs.length).toBeGreaterThanOrEqual(3);

    const userMsg = convMsgs.find((m) => m.senderId === 'user');
    const m1 = convMsgs.find((m) => m.senderId === 'bot-1');
    const m2 = convMsgs.find((m) => m.senderId === 'bot-2');

    expect(userMsg).toBeDefined();
    expect(m1).toBeDefined();
    expect(m2).toBeDefined();
    expect(m1?.content).toContain('Mikroservis');
    expect(m2?.content).toContain('TypeScript');
  });
});
