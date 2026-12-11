import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { ApiService } from '../../../src/services/apiService';
import { Bot, ApiKeyConfig, Conversation } from '../../../src/types';
import { ChatArea } from '../../../src/components/ChatArea';
import { I18nProvider } from '../../../src/i18n/I18nContext';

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
      bulutbot_bots: [bot1, bot2],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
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

    const { result } = renderHook(() => useBulutStore());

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

  it('TC-X11-02: Coding topics instruct bots to tag the next bot on the last line and route turns accordingly', async () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'Mimar',
      role: 'Sistem Mimarı',
      systemPrompt: 'Mimari plan yap.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const bot2: Bot = {
      id: 'bot-2',
      name: 'Gelistirici',
      role: 'Yazılım Geliştirici',
      systemPrompt: 'Kod yaz.',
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
      id: 'group-code-1',
      title: 'Kodlama Ekibi',
      isGroup: true,
      participantBotIds: ['bot-1', 'bot-2'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_bots: [bot1, bot2],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
    });

    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        if (systemInstruction.includes('(Mimar)')) {
          return {
            text: 'API şemasını hazırladım.\n@Gelistirici'
          };
        }
        return {
          text: 'Endpoint kodunu yazdım ve tamamladım.'
        };
      }
    );

    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.setActiveConversationId('group-code-1');
    });

    await act(async () => {
      await result.current.sendMessage('@Mimar lütfen yeni bir kullanıcı API kodu yazalım.');
    });

    expect(callGeminiSpy).toHaveBeenCalledTimes(2);
    const firstSystemPrompt = callGeminiSpy.mock.calls[0][2];
    expect(firstSystemPrompt).toContain('EN SON SATIRINDA');
    expect(firstSystemPrompt).toContain('LİMİT VE TOKEN TASARRUFU');

    const m2 = result.current.messages.find((m) => m.senderId === 'bot-2');
    expect(m2).toBeDefined();
    expect(m2?.content).toContain('Endpoint kodunu yazdım');
  });

  it('TC-X11-03: stopGeneration halts an ongoing group discussion immediately', async () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'BotBir',
      role: 'Analist',
      systemPrompt: 'Analiz et.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const bot2: Bot = {
      id: 'bot-2',
      name: 'BotIki',
      role: 'Geliştirici',
      systemPrompt: 'Kodla.',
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
      id: 'group-stop-1',
      title: 'Durdurma Test Odası',
      isGroup: true,
      participantBotIds: ['bot-1', 'bot-2'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_bots: [bot1, bot2],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
    });

    let resolveSecondCall!: (val: { text: string }) => void;
    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        if (systemInstruction.includes('(BotBir)')) {
          return { text: 'İlk bot yanıtladı.\n@BotIki' };
        }
        return new Promise((resolve) => {
          resolveSecondCall = resolve;
        });
      }
    );

    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.setActiveConversationId('group-stop-1');
    });

    let sendPromise!: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage('Yeni bir script yazalım.');
    });

    // İkinci bot çağrısının başlamasını bekle
    await vi.waitFor(() => {
      expect(callGeminiSpy).toHaveBeenCalledTimes(2);
    });

    // Kullanıcı durdur butonuna basar
    act(() => {
      result.current.stopGeneration();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.activeRespondingBotName).toBeNull();

    // Durdurulduktan sonra ikinci botun eski çağrısı sonradan çözülse bile mesaj eklenmemeli
    if (resolveSecondCall) {
      resolveSecondCall({ text: 'Bu yanıt eklenmemeli.' });
    }
    await act(async () => {
      await sendPromise;
    });

    const bot2Msgs = result.current.messages.filter((m) => m.senderId === 'bot-2');
    expect(bot2Msgs.length).toBe(0);
  });

  it('TC-X11-04: English mode (en) uses English orchestration prompts and prioritizes coder after planner', async () => {
    const plannerBot: Bot = {
      id: 'bot-plan',
      name: 'ArchitectAI',
      role: 'System Architect & Planner',
      systemPrompt: 'Plan the system.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const reviewerBot: Bot = {
      id: 'bot-rev',
      name: 'QABot',
      role: 'QA Tester',
      systemPrompt: 'Test the code.',
      avatarShape: 'hexagon',
      avatarColor: 'amber',
      modelId: 'gemini-3.8-flash'
    };

    const coderBot: Bot = {
      id: 'bot-code',
      name: 'CoderAI',
      role: 'Software Developer',
      systemPrompt: 'Write clean code.',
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
      id: 'group-en-1',
      title: 'English Dev Room',
      isGroup: true,
      participantBotIds: ['bot-rev', 'bot-code', 'bot-plan'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_language: 'en',
      bulutbot_bots: [reviewerBot, coderBot, plannerBot],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
    });

    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        if (systemInstruction.includes('(ArchitectAI)')) {
          return { text: 'Plan is ready.\n@CoderAI' };
        }
        if (systemInstruction.includes('(CoderAI)')) {
          return { text: 'Implemented the endpoint.\n@QABot' };
        }
        return { text: 'All tests passed.' };
      }
    );

    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.setActiveConversationId('group-en-1');
    });

    await act(async () => {
      await result.current.sendMessage('Please write a REST API function in TypeScript.');
    });

    expect(callGeminiSpy).toHaveBeenCalledTimes(3);

    // 1. bot (ArchitectAI) çağrılırken İngilizce sistem promptu ve en önemli sonraki bot olarak @CoderAI önerilmeli
    const firstSysPrompt = callGeminiSpy.mock.calls[0][2];
    const firstUserPrompt = callGeminiSpy.mock.calls[0][4];
    expect(firstSysPrompt).toContain('[MULTI-AGENT GROUP DISCUSSION & BRAINSTORMING]');
    expect(firstSysPrompt).toContain('VERY LAST LINE');
    expect(firstUserPrompt).toContain('[NEXT MOST IMPORTANT STEP & LAST-LINE MENTION]');
    expect(firstUserPrompt).toContain('@CoderAI');

    // 2. bot CoderAI, 3. bot QABot olmalı
    expect(callGeminiSpy.mock.calls[1][2]).toContain('(CoderAI)');
    expect(callGeminiSpy.mock.calls[2][2]).toContain('(QABot)');
  });

  it('TC-X11-05: AIs can reply back and forth to each other in group chat beyond 1 message per bot', async () => {
    const bot1: Bot = {
      id: 'bot-a',
      name: 'Bulut Bot',
      role: 'Sistem Mimarı',
      systemPrompt: 'Mimari tartış.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const bot2: Bot = {
      id: 'bot-b',
      name: 'Kodcu Bot',
      role: 'Yazılım Geliştirici',
      systemPrompt: 'Kodlama tartış.',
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
      id: 'group-dialogue-1',
      title: 'AI Sohbet Odası',
      isGroup: true,
      participantBotIds: ['bot-a', 'bot-b'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_bots: [bot1, bot2],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
    });

    let turnCount = 0;
    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        turnCount += 1;
        if (systemInstruction.includes('(Bulut Bot)')) {
          if (turnCount === 1) {
            return { text: 'Selam @Kodcu Bot, sence önbellek için Redis mi kullanalım?' };
          }
          return { text: 'Harika, o zaman Redis ile başlayalım.\n@Kodcu Bot' };
        }
        if (systemInstruction.includes('(Kodcu Bot)')) {
          if (turnCount === 2) {
            return { text: 'Evet @Bulut, Redis çok uygun. Peki TTL süresi ne olsun?' };
          }
          return { text: 'Anlaştık, Redis kurulumunu başlatıyorum.' };
        }
        return { text: 'Tamam.' };
      }
    );

    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.setActiveConversationId('group-dialogue-1');
    });

    await act(async () => {
      await result.current.sendMessage('Kendi aranızda önbellek stratejisini tartışın.');
    });

    // İki bot karşılıklı en az 1'den fazla tur (toplam 4 mesaj) konuşabilmeli
    expect(callGeminiSpy).toHaveBeenCalledTimes(4);

    const bot1Msgs = result.current.messages.filter((m) => m.senderId === 'bot-a');
    const bot2Msgs = result.current.messages.filter((m) => m.senderId === 'bot-b');
    expect(bot1Msgs.length).toBe(2);
    expect(bot2Msgs.length).toBe(2);
  });

  it('TC-X11-06: User-tagged bot in group triggers teammate and allows back-and-forth reply with normalized @mentions', async () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'Geliştirici Bot',
      role: 'Yazılım Geliştirici',
      systemPrompt: 'Kod geliştir.',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-3.8-flash'
    };

    const bot2: Bot = {
      id: 'bot-2',
      name: 'Güvenlik Uzmanı',
      role: 'Güvenlik Denetçisi',
      systemPrompt: 'Güvenliği denetle.',
      avatarShape: 'shield',
      avatarColor: 'red',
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
      id: 'group-tagged-dialogue',
      title: 'Güvenlik Odası',
      isGroup: true,
      participantBotIds: ['bot-1', 'bot-2'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_bots: [bot1, bot2],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [groupConv]
    });

    let callNum = 0;
    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        callNum += 1;
        if (systemInstruction.includes('(Geliştirici Bot)')) {
          if (callNum === 1) {
            return { text: 'İlk taslağı hazırladım.\n@Güvenlik Uzmanı' };
          }
          return { text: 'Haklısın, doğrulamayı ekledim.' };
        }
        return { text: 'Token doğrulaması eksik görünüyor.\n@Gelistirici Bot' };
      }
    );

    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.setActiveConversationId('group-tagged-dialogue');
    });

    await act(async () => {
      await result.current.sendMessage('@Geliştirici Bot lütfen auth modülünü incele.');
    });

    // Geliştirici Bot -> Güvenlik Uzmanı -> Geliştirici Bot (3 tur)
    expect(callGeminiSpy).toHaveBeenCalledTimes(3);
    expect(result.current.messages.filter((m) => m.senderId === 'bot-1').length).toBe(2);
    expect(result.current.messages.filter((m) => m.senderId === 'bot-2').length).toBe(1);
  });

  it('TC-X11-07: User-selected managerBotId prioritizes chosen bot as supervisor even over role-based ordering', async () => {
    const plannerBot: Bot = {
      id: 'bot-plan',
      name: 'Planlayıcı Bot',
      role: 'Sistem Mimarı',
      systemPrompt: 'Mimari plan yap.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    const coderBot: Bot = {
      id: 'bot-code',
      name: 'Kodcu Bot',
      role: 'Yazılım Geliştirici',
      systemPrompt: 'Kod yaz.',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-3.8-flash'
    };

    const qaBot: Bot = {
      id: 'bot-qa',
      name: 'Test Uzmanı',
      role: 'QA Denetçisi',
      systemPrompt: 'Test yap.',
      avatarShape: 'shield',
      avatarColor: 'red',
      modelId: 'gemini-3.8-flash'
    };

    const apiKey: ApiKeyConfig = {
      id: 'key-gemini',
      name: 'Gemini Key',
      provider: 'gemini',
      key: 'mock-gemini-key',
      createdAt: Date.now()
    };

    mockStorage.seed({
      bulutbot_bots: [plannerBot, coderBot, qaBot],
      bulutbot_api_keys: [apiKey]
    });

    const callGeminiSpy = vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, systemInstruction) => {
        if (systemInstruction.includes('(Test Uzmanı)')) {
          return { text: 'Yönetici olarak süreci başlatıyorum.\n@Planlayıcı Bot' };
        }
        if (systemInstruction.includes('(Planlayıcı Bot)')) {
          return { text: 'Mimari hazır.\n@Kodcu Bot' };
        }
        return { text: 'Kod tamamlandı.' };
      }
    );

    const { result } = renderHook(() => useBulutStore());

    let groupId = '';
    act(() => {
      const conv = result.current.createGroupChat(
        'Özel Yönetici Grubu',
        ['bot-plan', 'bot-code', 'bot-qa'],
        undefined,
        'bot-qa'
      );
      groupId = conv.id;
    });

    expect(result.current.activeConversation?.managerBotId).toBe('bot-qa');

    await act(async () => {
      await result.current.sendMessage('Yeni modülün geliştirme ve test kodunu hazırlayalım.');
    });

    // Kullanıcı Test Uzmanı'nı yönetici seçtiği için ilk çağrılan bot Test Uzmanı olmalı
    expect(callGeminiSpy).toHaveBeenCalledTimes(3);
    expect(callGeminiSpy.mock.calls[0][2]).toContain('(Test Uzmanı)');
    expect(callGeminiSpy.mock.calls[0][2]).toContain('[YÖNETİCİ BOT ROLÜ]');
    expect(callGeminiSpy.mock.calls[0][4]).toContain('İş Akışı ve Strateji Yönetimi (Test Uzmanı)');

    // Yönetici sonradan değiştirilebilmeli
    act(() => {
      result.current.updateConversationManager(groupId, 'bot-code');
    });
    expect(result.current.activeConversation?.managerBotId).toBe('bot-code');
  });

  it('TC-X11-08: updateGroupChat edits title/members/manager and deleteConversation removes group safely', () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'Bot Bir',
      role: 'Analist',
      systemPrompt: '',
      avatarShape: 'circle',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };
    const bot2: Bot = {
      id: 'bot-2',
      name: 'Bot İki',
      role: 'Geliştirici',
      systemPrompt: '',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-3.8-flash'
    };
    const bot3: Bot = {
      id: 'bot-3',
      name: 'Bot Üç',
      role: 'Tasarımcı',
      systemPrompt: '',
      avatarShape: 'cloud',
      avatarColor: 'purple',
      modelId: 'gemini-3.8-flash'
    };

    mockStorage.seed({
      bulutbot_bots: [bot1, bot2, bot3],
      bulutbot_conversations: [
        {
          id: 'dm-bot-1',
          title: 'Bot Bir',
          isGroup: false,
          participantBotIds: ['bot-1'],
          createdAt: 1,
          updatedAt: 1
        }
      ]
    });

    const { result } = renderHook(() => useBulutStore());

    let groupId = '';
    act(() => {
      const conv = result.current.createGroupChat('İlk Grup', ['bot-1', 'bot-2'], undefined, 'bot-2');
      groupId = conv.id;
    });

    // Üye ekle, eski yöneticiyi çıkar -> yönetici otomatik temizlenmeli
    act(() => {
      result.current.updateGroupChat(groupId, {
        title: 'Güncel Ekip',
        participantBotIds: ['bot-1', 'bot-3'],
        managerBotId: 'bot-2'
      });
    });

    expect(result.current.activeConversation?.title).toBe('Güncel Ekip');
    expect(result.current.activeConversation?.participantBotIds).toEqual(['bot-1', 'bot-3']);
    expect(result.current.activeConversation?.managerBotId).toBeUndefined();

    // Yeni üyeyi yönetici ata
    act(() => {
      result.current.updateGroupChat(groupId, { managerBotId: 'bot-3' });
    });
    expect(result.current.activeConversation?.managerBotId).toBe('bot-3');

    // Grubu sil -> aktif sohbet güvenli biçimde başka sohbete geçmeli
    act(() => {
      result.current.deleteConversation(groupId);
    });
    expect(result.current.conversations.some((c) => c.id === groupId)).toBe(false);
    expect(result.current.activeConversationId).toBe('dm-bot-1');
  });

  it('TC-X11-09: Group chat model/effort panel lets user update each participating bot independently', () => {
    const bot1: Bot = {
      id: 'bot-1',
      name: 'Mimar Bot',
      role: 'Mimari',
      systemPrompt: '',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash',
      effort: 'medium'
    };
    const bot2: Bot = {
      id: 'bot-2',
      name: 'Kodcu Bot',
      role: 'Geliştirici',
      systemPrompt: '',
      avatarShape: 'squircle',
      avatarColor: 'green',
      modelId: 'gemini-2.0-flash',
      effort: 'low'
    };
    const groupConv: Conversation = {
      id: 'group-models',
      title: 'Çoklu Model Grubu',
      isGroup: true,
      participantBotIds: ['bot-1', 'bot-2'],
      createdAt: 1,
      updatedAt: 1
    };

    const onUpdateBotModel = vi.fn();
    const onUpdateBotEffort = vi.fn();

    render(
      <I18nProvider>
        <ChatArea
          conversation={groupConv}
          bots={[bot1, bot2]}
          messages={[]}
          isLoading={false}
          onSendMessage={vi.fn()}
          onResolveTool={vi.fn()}
          onOpenNewBotModal={vi.fn()}
          onUpdateBotModel={onUpdateBotModel}
          onUpdateBotEffort={onUpdateBotEffort}
        />
      </I18nProvider>
    );

    // Alt model seçici butonunu aç (ilk bot seçili görünür)
    fireEvent.click(screen.getByText('Gemini 3.8 Flash'));

    // Panelde grup botları listesi görünmeli ve Kodcu Bot seçilebilmeli
    expect(screen.getByText(/Grup Botları \(2\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Kodcu Bot'));

    // Kodcu Bot için efor ve model değiştir
    fireEvent.click(screen.getByRole('button', { name: 'high' }));
    expect(onUpdateBotEffort).toHaveBeenCalledWith('bot-2', 'high');

    fireEvent.click(screen.getByText('gpt-4o'));
    expect(onUpdateBotModel).toHaveBeenCalledWith('bot-2', 'gpt-4o');
  });

  it('TC-X11-10: sendMessage updates bot message live during streaming without creating duplicate bubbles', async () => {
    const bot1: Bot = {
      id: 'bot-stream',
      name: 'Akış Bot',
      role: 'Asistan',
      systemPrompt: 'Cevap ver.',
      avatarShape: 'cloud',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };
    const apiKey: ApiKeyConfig = {
      id: 'key-gemini',
      name: 'Gemini Key',
      provider: 'gemini',
      key: 'mock-key',
      createdAt: 1
    };
    const dmConv: Conversation = {
      id: 'dm-bot-stream',
      title: 'Akış Bot',
      isGroup: false,
      participantBotIds: ['bot-stream'],
      createdAt: 1,
      updatedAt: 1
    };

    mockStorage.seed({
      bulutbot_bots: [bot1],
      bulutbot_api_keys: [apiKey],
      bulutbot_conversations: [dmConv]
    });

    let finishStream!: () => void;
    let triggerChunk!: (delta: string, full: string) => void;
    vi.spyOn(ApiService, 'callGemini').mockImplementation(
      async (_key, _model, _sys, _hist, _prompt, _imgs, streamOpts) => {
        triggerChunk = (d, f) => streamOpts?.onChunk?.(d, f);
        await new Promise<void>((resolve) => {
          finishStream = resolve;
        });
        return { text: 'Parça 1 Parça 2', toolCalls: [] };
      }
    );

    const { result } = renderHook(() => useBulutStore());
    act(() => {
      result.current.setActiveConversationId('dm-bot-stream');
    });

    let sendPromise!: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage('Merhaba');
    });

    await vi.waitFor(() => {
      expect(typeof triggerChunk).toBe('function');
    });

    // İlk parça geldiğinde mesaj canlı olarak isStreaming=true ile görünmeli
    act(() => {
      triggerChunk('Parça 1 ', 'Parça 1 ');
    });
    let botMsgs = result.current.messages.filter((m) => m.senderId === 'bot-stream');
    expect(botMsgs).toHaveLength(1);
    expect(botMsgs[0].content).toBe('Parça 1');
    expect(botMsgs[0].isStreaming).toBe(true);

    // İkinci parça geldiğinde aynı mesaj güncellenmeli (çift balon oluşmamalı)
    act(() => {
      triggerChunk('Parça 2', 'Parça 1 Parça 2');
    });
    botMsgs = result.current.messages.filter((m) => m.senderId === 'bot-stream');
    expect(botMsgs).toHaveLength(1);
    expect(botMsgs[0].content).toBe('Parça 1 Parça 2');

    // Akış tamamlandığında isStreaming=false olmalı
    act(() => {
      finishStream();
    });
    await act(async () => {
      await sendPromise;
    });

    botMsgs = result.current.messages.filter((m) => m.senderId === 'bot-stream');
    expect(botMsgs).toHaveLength(1);
    expect(botMsgs[0].content).toBe('Parça 1 Parça 2');
    expect(botMsgs[0].isStreaming).toBe(false);
  });
});
