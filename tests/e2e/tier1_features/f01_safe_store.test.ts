import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { Bot, ApiKeyConfig, Conversation, Message } from '../../../src/types';

describe('Feature 1 (Tier 1): Safe Store Initialization', () => {
  it('TC-F01-01: Cold boot with pristine storage initializes default state', () => {
    mockStorage.clear();
    const { result } = renderHook(() => useBulutStore());

    expect(result.current.bots).toBeDefined();
    expect(result.current.bots.length).toBeGreaterThanOrEqual(1);
    expect(result.current.bots[0].name).toBe('Bulut Bot');
    expect(result.current.apiKeys).toEqual([]);
    expect(result.current.themeMode).toBe('dark');
    expect(result.current.systemAccessMode).toBe('permission_required');
    expect(result.current.activeConversationId).toBe('dm-bot-1');
  });

  it('TC-F01-02: Boot with valid stored bots list restores custom bots', () => {
    const customBots: Bot[] = [
      {
        id: 'bot-custom-1',
        name: 'Analiz Botu',
        role: 'Veri Uzmanı',
        systemPrompt: 'Analiz yap',
        avatarShape: 'hexagon',
        avatarColor: 'purple',
        avatarExpression: 'curious',
        modelId: 'gemini-3.8-flash'
      },
      {
        id: 'bot-custom-2',
        name: 'Kodlama Botu',
        role: 'Geliştirici',
        systemPrompt: 'Kod yaz',
        avatarShape: 'squircle',
        avatarColor: 'green',
        avatarExpression: 'happy',
        modelId: 'gemini-3.8-flash'
      }
    ];

    mockStorage.seed({ bulutbot_bots: customBots });
    const { result } = renderHook(() => useBulutStore());

    expect(result.current.bots.length).toBe(2);
    expect(result.current.bots[0].name).toBe('Analiz Botu');
    expect(result.current.bots[1].name).toBe('Kodlama Botu');
  });

  it('TC-F01-03: Boot with valid API keys populates apiKeys collection', () => {
    const customKeys: ApiKeyConfig[] = [
      {
        id: 'key-gemini',
        name: 'Gemini Pro Key',
        provider: 'gemini',
        key: 'AIzaSyTest123456789',
        createdAt: Date.now()
      }
    ];

    mockStorage.seed({ bulutbot_api_keys: customKeys });
    const { result } = renderHook(() => useBulutStore());

    expect(result.current.apiKeys.length).toBe(1);
    expect(result.current.apiKeys[0].provider).toBe('gemini');
    expect(result.current.apiKeys[0].key).toBe('AIzaSyTest123456789');
  });

  it('TC-F01-04: Boot with stored conversations and messages restores chat history', () => {
    const customConvs: Conversation[] = [
      {
        id: 'conv-arch',
        title: 'Mimari Tartışma',
        isGroup: false,
        participantBotIds: ['bot-1'],
        createdAt: 1000,
        updatedAt: 2000
      }
    ];
    const customMessages: Record<string, Message[]> = {
      'conv-arch': [
        {
          id: 'msg-1',
          conversationId: 'conv-arch',
          senderId: 'user',
          senderName: 'Yağız',
          senderAvatar: { shape: 'circle', color: 'blue' },
          content: 'Sistem mimarisini gözden geçirelim.',
          timestamp: 1500
        }
      ]
    };

    mockStorage.seed({
      bulutbot_conversations: customConvs,
      bulutbot_messages: customMessages
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.conversations.length).toBe(1);
    expect(result.current.conversations[0].title).toBe('Mimari Tartışma');
    expect(result.current.messages.length).toBe(1);
    expect(result.current.messages[0].content).toBe('Sistem mimarisini gözden geçirelim.');
  });

  it('TC-F01-05: Boot with custom theme and access mode reflects immediately', () => {
    mockStorage.seed({
      bulutbot_theme_mode: 'light',
      bulutbot_system_access_mode: 'full_access'
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.themeMode).toBe('light');
    expect(result.current.systemAccessMode).toBe('full_access');
  });
});
