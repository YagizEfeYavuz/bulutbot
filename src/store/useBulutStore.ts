import { useState, useEffect, useRef } from 'react';
import {
  Bot,
  ApiKeyConfig,
  Conversation,
  Message,
  ToolCall,
  AvatarShape,
  AvatarColor,
  AvatarExpression,
  ApiProvider,
  SystemAccessMode,
  ThemeMode,
  MailMessage,
  AttachedImage,
  ScheduledTask
} from '../types';
import { ApiService } from '../services/apiService';
import { McpService } from '../services/mcpService';
import { ToolExecutor } from '../services/toolExecutor';
import { SystemService } from '../services/systemService';
import { TaskSchedulerService } from '../services/taskSchedulerService';
import { MemoryService } from '../services/memoryService';
import { KnowledgeService } from '../services/knowledgeService';
import { CustomToolService } from '../services/customToolService';
import { UsageService } from '../services/usageService';
import { OrchestratorService } from '../services/orchestratorService';
import { safeJsonParse } from './safeJson';
import { DEFAULT_INITIAL_BOT, DEFAULT_CONVERSATIONS, INITIAL_MAILS } from './defaults';
import { buildSystemPromptSection } from '../services/promptBuilder';

export { safeJsonParse } from './safeJson';

export function useBulutStore() {
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem('bulutbot_username') || '';
  });

  // Sistem kullanıcı adını otomatik tespit et (eğer kullanıcı önceden özel bir ad belirlemediyse)
  useEffect(() => {
    const saved = localStorage.getItem('bulutbot_username');
    if (!saved) {
      SystemService.getSystemInfo().then((info) => {
        const detected = info?.username?.trim();
        if (detected) {
          setUserName(detected);
        } else {
          setUserName('Kullanıcı');
        }
      }).catch(() => {
        setUserName('Kullanıcı');
      });
    }
  }, []);

  // Tema Durumu: Siyah (dark) / Beyaz (light)
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    return (localStorage.getItem('bulutbot_theme_mode') as ThemeMode) || 'dark';
  });

  const toggleTheme = () => {
    const nextTheme: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeModeState(nextTheme);
    localStorage.setItem('bulutbot_theme_mode', nextTheme);
  };

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem('bulutbot_theme_mode', mode);
  };

  // PC Erişim Modu (İzinli vs Her Şeye Erişimli)
  const [systemAccessMode, setSystemAccessModeState] = useState<SystemAccessMode>(() => {
    return (localStorage.getItem('bulutbot_system_access_mode') as SystemAccessMode) || 'permission_required';
  });

  const setSystemAccessMode = (mode: SystemAccessMode) => {
    setSystemAccessModeState(mode);
    localStorage.setItem('bulutbot_system_access_mode', mode);
  };

  const [hasOnboarded, setHasOnboarded] = useState<boolean>(() => {
    return localStorage.getItem('bulutbot_onboarded') === 'true';
  });

  // Bot listesi yönetimi
  const [bots, setBots] = useState<Bot[]>(() => {
    return safeJsonParse<Bot[]>(localStorage.getItem('bulutbot_bots'), [DEFAULT_INITIAL_BOT]);
  });

  const [apiKeys, setApiKeys] = useState<ApiKeyConfig[]>(() => {
    return safeJsonParse<ApiKeyConfig[]>(localStorage.getItem('bulutbot_api_keys'), []);
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    return safeJsonParse<Conversation[]>(localStorage.getItem('bulutbot_conversations'), DEFAULT_CONVERSATIONS);
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    return conversations[0]?.id || 'dm-bot-1';
  });

  const [messages, setMessages] = useState<Record<string, Message[]>>(() => {
    return safeJsonParse<Record<string, Message[]>>(localStorage.getItem('bulutbot_messages'), {
      'dm-bot-1': [
        {
          id: 'welcome-msg',
          conversationId: 'dm-bot-1',
          senderId: 'bot-1',
          senderName: 'Bulut Bot',
          senderRole: 'Akıllı Asistan',
          senderAvatar: { shape: 'circle', color: 'blue', expression: 'neutral' },
          content: 'Selam! Göreve hazırım, senin için ne yapmamı istersin?',
          timestamp: Date.now()
        }
      ]
    });
  });

  // Mailbox Mesajları
  const [mailMessages, setMailMessages] = useState<MailMessage[]>(() => {
    return safeJsonParse<MailMessage[]>(localStorage.getItem('bulutbot_mail_messages'), INITIAL_MAILS);
  });

  // Otonom Görevler (Scheduled Tasks)
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(() => {
    return safeJsonParse<ScheduledTask[]>(localStorage.getItem('bulutbot_scheduled_tasks'), []);
  });

  const [isLoading, setIsLoading] = useState(false);
  const [activeRespondingBotName, setActiveRespondingBotName] = useState<string | null>(null);
  const activeRunIdRef = useRef(0);
  const stopResolversRef = useRef<Set<() => void>>(new Set());
  const abortControllersRef = useRef<Set<AbortController>>(new Set());

  const stopGeneration = () => {
    activeRunIdRef.current += 1;
    abortControllersRef.current.forEach((ctrl) => {
      try {
        ctrl.abort();
      } catch {
        // Zaten iptal edildiyse yoksay
      }
    });
    abortControllersRef.current.clear();
    stopResolversRef.current.forEach((resolve) => resolve());
    stopResolversRef.current.clear();
    setMessages((prev) => {
      const list = prev[activeConversationId];
      if (!list || !list.some((m) => m.isStreaming)) return prev;
      return {
        ...prev,
        [activeConversationId]: list.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
      };
    });
    setIsLoading(false);
    setActiveRespondingBotName(null);
  };

  // Yerel depolama senkronizasyonları
  useEffect(() => {
    localStorage.setItem('bulutbot_username', userName);
  }, [userName]);

  useEffect(() => {
    localStorage.setItem('bulutbot_onboarded', hasOnboarded ? 'true' : 'false');
  }, [hasOnboarded]);

  useEffect(() => {
    localStorage.setItem('bulutbot_bots', JSON.stringify(bots));
  }, [bots]);

  useEffect(() => {
    localStorage.setItem('bulutbot_api_keys', JSON.stringify(apiKeys));
  }, [apiKeys]);

  useEffect(() => {
    localStorage.setItem('bulutbot_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    localStorage.setItem('bulutbot_messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('bulutbot_mail_messages', JSON.stringify(mailMessages));
  }, [mailMessages]);

  useEffect(() => {
    localStorage.setItem('bulutbot_scheduled_tasks', JSON.stringify(scheduledTasks));
  }, [scheduledTasks]);

  // Onboarding Tamamlama
  const completeOnboarding = (data: {
    userName?: string;
    botName: string;
    shape: AvatarShape;
    color: AvatarColor;
    expression?: AvatarExpression;
    apiKey: string;
    provider: ApiProvider;
    modelName: string;
    systemAccessMode?: SystemAccessMode;
  }) => {
    if (data.systemAccessMode) {
      setSystemAccessMode(data.systemAccessMode);
    }

    const finalUserName = data.userName?.trim() || userName || 'Kullanıcı';
    setUserName(finalUserName);
    localStorage.setItem('bulutbot_username', finalUserName);

    const newBot: Bot = {
      id: 'bot-' + Date.now(),
      name: data.botName,
      role: 'Kişisel Asistan',
      systemPrompt: `Sen ${data.botName} adında bir yapay zeka asistanısın.`,
      avatarShape: data.shape,
      avatarColor: data.color,
      avatarExpression: data.expression || 'neutral',
      modelId: data.modelName,
      systemAccessMode: data.systemAccessMode || 'permission_required'
    };

    setBots([newBot]);

    if (data.apiKey) {
      const newKey: ApiKeyConfig = {
        id: 'key-' + Date.now(),
        name: `${data.provider.toUpperCase()} Anahtarı`,
        provider: data.provider,
        key: data.apiKey,
        modelName: data.modelName,
        createdAt: Date.now()
      };
      setApiKeys([newKey]);
    }

    const newDm: Conversation = {
      id: 'dm-' + newBot.id,
      title: data.botName,
      isGroup: false,
      participantBotIds: [newBot.id],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setConversations([newDm]);
    setActiveConversationId(newDm.id);

    setMessages({
      [newDm.id]: [
        {
          id: 'welcome-msg',
          conversationId: newDm.id,
          senderId: newBot.id,
          senderName: newBot.name,
          senderRole: newBot.role,
          senderAvatar: {
            shape: newBot.avatarShape,
            color: newBot.avatarColor,
            expression: newBot.avatarExpression
          },
          content: `Selam ${finalUserName}! Ben ${newBot.name}. Göreve hazırım, senin için ne yapmamı istersin?`,
          timestamp: Date.now()
        }
      ]
    });

    setMailMessages([
      {
        id: 'mail-' + Date.now(),
        senderId: newBot.id,
        senderName: newBot.name,
        senderAvatar: {
          shape: newBot.avatarShape,
          color: newBot.avatarColor,
          expression: newBot.avatarExpression
        },
        recipientId: 'user',
        recipientName: finalUserName,
        subject: `BulutBot Sistemine Hoş Geldin ${finalUserName}! 📬`,
        body: `Selam ${finalUserName},\n\nYeni bot odaklı komuta merkezine hoş geldin. Ben ${newBot.name}, senin için hazırım.\n\nİstediğin zaman sol menüden bana yazabilir, görevler atayabilir veya sistem üzerinden araçlarımı kullanabilirsin!\n\nSevgiler,\n${newBot.name}`,
        timestamp: Date.now(),
        status: 'unread'
      }
    ]);

    setHasOnboarded(true);
  };

  // Bot İşlemleri
  const addBot = (botData: Omit<Bot, 'id'>) => {
    const newBot: Bot = { ...botData, id: 'bot-' + Date.now() };
    setBots((prev) => [...prev, newBot]);

    const newDm: Conversation = {
      id: 'dm-' + newBot.id,
      title: newBot.name,
      isGroup: false,
      participantBotIds: [newBot.id],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setConversations((prev) => [...prev, newDm]);
    setActiveConversationId(newDm.id);

    setMessages((prev) => ({
      ...prev,
      [newDm.id]: [
        {
          id: 'bot-welcome-' + Date.now(),
          conversationId: newDm.id,
          senderId: newBot.id,
          senderName: newBot.name,
          senderRole: newBot.role,
          senderAvatar: {
            shape: newBot.avatarShape,
            color: newBot.avatarColor,
            expression: newBot.avatarExpression
          },
          content: `Selam ${userName}, ben ${newBot.name}. ${newBot.role} olarak göreve başladım! Nasıl yardımcı olabilirim?`,
          timestamp: Date.now()
        }
      ]
    }));

    return newBot;
  };

  const updateBot = (id: string, updates: Partial<Bot>) => {
    setBots((prev) => prev.map((b) => (b.id === id ? { ...b, ...updates } : b)));
    if (updates.name) {
      setConversations((prev) =>
        prev.map((c) =>
          !c.isGroup && c.participantBotIds.includes(id) ? { ...c, title: updates.name! } : c
        )
      );
    }
  };

  const deleteBot = (id: string) => {
    setBots((prev) => prev.filter((b) => b.id !== id));
    setConversations((prev) =>
      prev.filter((c) => !(c.participantBotIds.length === 1 && c.participantBotIds[0] === id))
    );
  };

  // Mailbox İşlemleri: Karakterlere Yazma & Yanıt Alma
  const sendMail = async (data: { recipientId: string; subject: string; body: string }) => {
    const targetBot = bots.find((b) => b.id === data.recipientId) || bots[0];
    const newMailId = 'mail-' + Date.now();

    const userMail: MailMessage = {
      id: newMailId,
      senderId: 'user',
      senderName: userName,
      senderAvatar: { shape: 'circle', color: 'blue', expression: 'neutral' },
      recipientId: targetBot?.id || 'unknown',
      recipientName: targetBot?.name || 'Bot',
      subject: data.subject,
      body: data.body,
      timestamp: Date.now(),
      status: 'unread'
    };

    setMailMessages((prev) => [userMail, ...prev]);

    // Karakterin mektubu işlemesi ve yanıt oluşturması
    try {
      const matchedKey =
        apiKeys.find((k) => k.id === targetBot?.apiKeyId) ||
        apiKeys.find((k) => k.provider === 'gemini') ||
        apiKeys[0];

      let replyText = '';

      if (matchedKey && (matchedKey.key || matchedKey.provider === 'ollama' || matchedKey.provider === 'lmstudio')) {
        const mailPrompt = `[POSTA KUTUSU - RESMİ İLETİ / RAPOR]\nKullanıcı ${userName} sana bir mektup/talimat gönderdi.\nKonu: ${data.subject}\nİçerik: ${data.body}\n\nLütfen bir e-posta / rapor formatında profesyonel, net ve eyleme dönük bir yanıt hazırla. Başlığa bot adını veya köşeli parantez ekleme.`;

        const res = await ApiService.callProviderWithFailover(
          matchedKey,
          apiKeys,
          targetBot?.modelId || matchedKey.modelName || '',
          targetBot?.systemPrompt || '',
          [],
          mailPrompt
        );
        replyText = ApiService.cleanBotPrefix(res.text);
      } else {
        replyText = `Sayın ${userName},\n\n"${data.subject}" konulu iletinizi aldım. Talimatlarınız doğrultusunda gerekli incelemeyi başlattım. Herhangi bir ek bilgi gerektiğinde size buradan geri döneceğim.\n\nİyi çalışmalar,\n${targetBot?.name} (${targetBot?.role})`;
      }

      // Yanıtı güncelle
      setMailMessages((prev) =>
        prev.map((m) =>
          m.id === newMailId
            ? {
                ...m,
                status: 'replied',
                replyContent: replyText,
                replyTimestamp: Date.now()
              }
            : m
        )
      );
    } catch (e: any) {
      setMailMessages((prev) =>
        prev.map((m) =>
          m.id === newMailId
            ? {
                ...m,
                status: 'replied',
                replyContent: `İletiniz başarıyla teslim alındı. (İşlem notu: ${e.message})`,
                replyTimestamp: Date.now()
              }
            : m
        )
      );
    }
  };

  const replyMail = async (mailId: string, replyContent: string) => {
    setMailMessages((prev) =>
      prev.map((m) =>
        m.id === mailId
          ? {
              ...m,
              replyContent: (m.replyContent ? m.replyContent + '\n\n---\n\n' : '') + replyContent,
              replyTimestamp: Date.now(),
              status: 'replied'
            }
          : m
      )
    );
  };

  const deleteMail = (mailId: string) => {
    setMailMessages((prev) => prev.filter((m) => m.id !== mailId));
  };

  // API Anahtarı İşlemleri
  const addApiKey = (keyConfig: Omit<ApiKeyConfig, 'id' | 'createdAt'>) => {
    const newKey: ApiKeyConfig = {
      ...keyConfig,
      id: 'key-' + Date.now(),
      createdAt: Date.now()
    };
    setApiKeys((prev) => [...prev, newKey]);
    return newKey;
  };

  const deleteApiKey = (id: string) => {
    setApiKeys((prev) => prev.filter((k) => k.id !== id));
  };

  // Grup Sohbeti
  const createGroupChat = (
    title: string,
    participantBotIds: string[],
    workspacePath?: string,
    managerBotId?: string
  ) => {
    const newConv: Conversation = {
      id: 'group-' + Date.now(),
      title,
      isGroup: true,
      participantBotIds,
      managerBotId: managerBotId && participantBotIds.includes(managerBotId) ? managerBotId : undefined,
      workspacePath,
      botSessionIds: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
    return newConv;
  };

  const updateConversationManager = (conversationId: string, managerBotId?: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, managerBotId: managerBotId || undefined, updatedAt: Date.now() }
          : c
      )
    );
  };

  const updateGroupChat = (
    conversationId: string,
    updates: { title?: string; participantBotIds?: string[]; managerBotId?: string }
  ) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId || !c.isGroup) return c;
        const nextParticipants =
          updates.participantBotIds && updates.participantBotIds.length > 0
            ? updates.participantBotIds
            : c.participantBotIds;
        const rawManager =
          updates.managerBotId !== undefined ? updates.managerBotId : c.managerBotId;
        const nextManager =
          rawManager && nextParticipants.includes(rawManager) ? rawManager : undefined;
        return {
          ...c,
          title: updates.title?.trim() || c.title,
          participantBotIds: nextParticipants,
          managerBotId: nextManager,
          updatedAt: Date.now()
        };
      })
    );
  };

  const deleteConversation = (conversationId: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== conversationId);
      if (activeConversationId === conversationId) {
        setActiveConversationId(remaining[0]?.id || '');
      }
      return remaining;
    });
    setMessages((prev) => {
      if (!(conversationId in prev)) return prev;
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
  };

  const updateConversationWorkspace = (conversationId: string, workspacePath: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, workspacePath, botSessionIds: {}, updatedAt: Date.now() }
          : c
      )
    );
  };

  // Sohbet Mesajlarını Temizleme
  const clearMessages = (conversationId?: string) => {
    const targetId = conversationId || activeConversationId;
    if (!targetId) return;
    setMessages((prev) => ({
      ...prev,
      [targetId]: []
    }));
  };

  // Normal Mesaj Gönderme
  const sendMessage = async (content: string, attachedImages?: AttachedImage[]) => {
    if (!content.trim() && (!attachedImages || attachedImages.length === 0)) return;

    const currentConv = conversations.find((c) => c.id === activeConversationId);
    if (!currentConv) return;

    const userMsg: Message = {
      id: 'user-' + Date.now(),
      conversationId: activeConversationId,
      senderId: 'user',
      senderName: userName,
      senderAvatar: { shape: 'circle', color: 'blue', expression: 'neutral' },
      content,
      timestamp: Date.now(),
      attachedImages: attachedImages && attachedImages.length > 0 ? attachedImages : undefined
    };

    setMessages((prev) => ({
      ...prev,
      [activeConversationId]: [...(prev[activeConversationId] || []), userMsg]
    }));

    const runId = ++activeRunIdRef.current;
    setIsLoading(true);

    try {
      const convMessages = messages[activeConversationId] || [];
      const rollingHistory: { role: 'user' | 'assistant' | 'system'; content: string; name?: string }[] = convMessages.map((m) => ({
        role: m.senderId === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.senderId === 'user' ? m.content : `[${m.senderName} (${m.senderRole || 'Bot'})]: ${m.content}`,
        name: m.senderName
      }));

      let respondingBots: Bot[] = [];
      let isGroupDiscussion = false;
      const groupParticipants = bots.filter((b) => currentConv.participantBotIds.includes(b.id));
      const basePool = groupParticipants.length > 0 ? groupParticipants : bots;
      const isCodingTask = currentConv.isGroup && OrchestratorService.isCodingTopic(content);
      const lang: 'tr' | 'en' = localStorage.getItem('bulutbot_language') === 'en' ? 'en' : 'tr';

      const mentionedInAll = OrchestratorService.extractMentionedBotsInOrder(content, basePool);
      const mentionedFallback = mentionedInAll.length > 0
        ? mentionedInAll
        : OrchestratorService.extractMentionedBotsInOrder(content, bots);
      const pool = [...basePool];
      for (const mb of mentionedFallback) {
        if (!pool.some((p) => p.id === mb.id)) {
          pool.push(mb);
        }
      }

      if (!currentConv.isGroup) {
        if (mentionedFallback.length > 0) {
          respondingBots = [mentionedFallback[0]];
        } else {
          const singleBot = bots.find((b) => b.id === currentConv.participantBotIds[0]);
          if (singleBot) respondingBots = [singleBot];
        }
      } else {
        if (mentionedFallback.length > 0) {
          respondingBots = mentionedFallback;
          isGroupDiscussion = pool.length > 1 || mentionedFallback.length > 1;
        } else if (isCodingTask && pool.length > 1) {
          // Etiket yoksa kod yazma konusunda tüm grup botları iş akışı sırasıyla çalışır
          respondingBots = OrchestratorService.sortBotsByWorkflowStage(pool, currentConv.managerBotId).slice(0, 6);
          isGroupDiscussion = true;
        } else {
          // @ atılmazsa göreve uygun botlar seçilir ve grup tartışması başlar
          const selected = pool.length > 0
            ? OrchestratorService.selectRelevantBotsForTask(content, pool, currentConv.managerBotId)
            : (bots.length > 0 ? [bots[0]] : []);
          respondingBots = selected;
          isGroupDiscussion = pool.length > 1 || respondingBots.length > 1;
        }
      }

      let sysInfo: any = null;
      try {
        sysInfo = await SystemService.getSystemInfo();
      } catch (err) {
        console.warn('System info detection failed:', err);
      }

      if (activeRunIdRef.current !== runId) return;

      const platformName = sysInfo?.platform === 'win32'
        ? 'Windows'
        : sysInfo?.platform === 'darwin'
        ? 'macOS'
        : sysInfo?.platform === 'linux'
        ? 'Linux'
        : sysInfo?.platform || 'Linux';

      const osRelease = sysInfo?.release || '';
      const osArch = sysInfo?.arch || 'x64';
      const osHostname = sysInfo?.hostname || 'yerel-makine';
      const platformDesc = `${platformName} ${osRelease ? `(${osRelease}, ${osArch})` : `(${osArch})`}`.trim();

      // Çoklu bot oturumlarında görevleri alt görevlere ayrıştır
      const orchestrationPlan = isGroupDiscussion
        ? OrchestratorService.decomposeTask(content, respondingBots, lang, currentConv.managerBotId)
        : null;

      const turnQueue: Bot[] = [...respondingBots];
      const spokenBotIds = new Set<string>();
      const botTurnCounts = new Map<string, number>();
      const userExplicitlyTagged = currentConv.isGroup && mentionedFallback.length > 0;
      let autoPlannerBotId: string | null = null;
      const initialBudget = UsageService.getAgyBudgetStatus();
      const maxTurns = isGroupDiscussion
        ? initialBudget.economyLevel === 'critical'
          ? Math.max(respondingBots.length, 2)
          : initialBudget.economyLevel === 'saving'
          ? Math.max(respondingBots.length, 3)
          : Math.min(Math.max(respondingBots.length * 2, 4), 6)
        : turnQueue.length;
      const maxTurnsPerBot = isGroupDiscussion
        ? Math.max(2, Math.ceil(maxTurns / Math.max(1, pool.length)))
        : 1;
      const sessionIdsMap: Record<string, string> = { ...(currentConv.botSessionIds || {}) };
      const teammatesDesc = pool
        .map((b) => `@${b.name} (${b.role}${currentConv.managerBotId === b.id ? ' - Yönetici' : ''})`)
        .join(', ');

      for (let i = 0; i < turnQueue.length && i < maxTurns; i++) {
        if (activeRunIdRef.current !== runId) break;
        const bot = turnQueue[i];
        const previousTurnCount = botTurnCounts.get(bot.id) || 0;
        spokenBotIds.add(bot.id);
        botTurnCounts.set(bot.id, previousTurnCount + 1);
        setActiveRespondingBotName(bot.name);

        const isFullAccess = systemAccessMode === 'full_access';
        let effectiveSystemPrompt = bot.systemPrompt;
        effectiveSystemPrompt += buildSystemPromptSection({
          botName: bot.name,
          userName,
          platformName,
          platformDesc,
          osHostname,
          isWindows: sysInfo?.platform === 'win32',
          isFullAccess
        });

        // Botun hafızasındaki ilgili bilgileri bağlama enjekte et
        const memoryContext = MemoryService.formatMemoryPrompt(bot.id, content);
        if (memoryContext) {
          effectiveSystemPrompt += `\n\n${memoryContext}`;
        }

        // Doğrulanmış MCP araçlarını bağlama enjekte et
        const mcpPrompt = McpService.formatPromptInstructions();
        if (mcpPrompt) {
          effectiveSystemPrompt += mcpPrompt;
        }

        // Yerel Bilgi Tabanı (RAG) kaynaklarını bağlama enjekte et
        const knowledgeContext = KnowledgeService.retrieveRelevantContext(content, bot.id);
        if (knowledgeContext) {
          effectiveSystemPrompt += knowledgeContext;
        }

        // Kullanıcı Tanımlı Özel Araçları bağlama enjekte et
        const customToolsPrompt = CustomToolService.formatPromptInstructions();
        if (customToolsPrompt) {
          effectiveSystemPrompt += customToolsPrompt;
        }

        // @gmail, @calendar vb. etiketler yalnızca Antigravity (agy) arka ucunda anlamlıdır; diğer sağlayıcılarda bu pluginler yoktur
        const pluginMentions: { tag: string; hint: string }[] = [
          { tag: '@gmail', hint: 'Kurulu `gmail` pluginini (ve ilgili CLI/MCP araçlarını) kullanarak kullanıcının Gmail gelen kutusuna/e-postalarına doğrudan bak ve istenen işlemi yap.' },
          { tag: '@calendar', hint: 'Kurulu `gcalendar` pluginini kullanarak kullanıcının Google Calendar takvimine/etkinliklerine bak ve istenen işlemi yap.' },
          { tag: '@drive', hint: 'Kurulu `gdrive` pluginini kullanarak kullanıcının Google Drive dosyalarına bak.' },
          { tag: '@docs', hint: 'Kurulu `gdocs` pluginini kullanarak Google Docs belgelerini oku veya düzenle.' },
          { tag: '@sheets', hint: 'Kurulu `gsheets` pluginini kullanarak Google Sheets tablolarını oku veya düzenle.' },
          { tag: '@slides', hint: 'Kurulu `gslides` pluginini kullanarak Google Slides sunumlarını oku veya oluştur.' }
        ];
        const lowerContent = content.toLowerCase();
        const activePluginHints = (bot.backend === 'agy' ? pluginMentions : [])
          .filter((p) => lowerContent.includes(p.tag))
          .map((p) => `- ${p.tag}: ${p.hint}`);
        if (activePluginHints.length > 0) {
          effectiveSystemPrompt += `\n\n[ANTIGRAVITY PLUGIN YÖNLENDİRMESİ]:\n${activePluginHints.join('\n')}`;
        }

        const nextImportantBot = isGroupDiscussion
          ? OrchestratorService.selectNextImportantBot(bot, content, pool, spokenBotIds, currentConv.managerBotId)
          : null;

        if (isGroupDiscussion) {
          const isDesignatedManager = currentConv.managerBotId === bot.id;
          if (lang === 'en') {
            const codingRuleEn = isCodingTask
              ? `\n[CODING WORKFLOW & LAST-LINE MENTION]:\nThis is a coding/development task. After finishing your part (${bot.role}), you MUST mention the most important next teammate (e.g. planner -> coder -> reviewer) as @BotName on the VERY LAST LINE of your message. When all key roles are done, provide a short summary without mentioning anyone.`
              : `\n[IMPORTANT HANDOFF]:\nAt the end of your message, if another specialist is needed next (e.g. planner -> coder), mention the most important next teammate as @BotName on the last line; otherwise wrap up concisely.`;
            const managerNoteEn = isDesignatedManager
              ? `\n- [MANAGER BOT ROLE]: The user selected you as the MANAGER (Supervisor Agent) for this group chat. Coordinate the team, clarify responsibilities, and guide teammates with @BotName when needed.`
              : '';

            effectiveSystemPrompt += `\n\n[MULTI-AGENT GROUP DISCUSSION & BRAINSTORMING]:
You are in the "${currentConv.title}" group room collaborating with other AI specialists.
Workspace Directory: ${currentConv.workspacePath || 'Default home directory'}.
Your role and expertise in this team: ${bot.role} (${bot.name}).
- Discuss naturally with teammates and pass the turn using @BotName when needed.
- [LIMIT & TOKEN ECONOMY]: Avoid long greetings, filler, or repeating previous messages; keep responses concise and focused so the group chat does not burn excessive quota/tokens.
- Contribute from your ${bot.role} perspective, write code, or propose the next concrete step.${managerNoteEn}${codingRuleEn}`;
          } else {
            const codingRuleTr = isCodingTask
              ? `\n[KODLAMA SIRASI & SON SATIR ETİKETLEME]:\nBu bir kod yazma/geliştirme görevidir. Kendi adımını (${bot.role}) tamamladıktan sonra, sıradaki en önemli diğer ekip arkadaşının (ör. plan yapan -> kodlayıcı -> test/denetim) devam edebilmesi için mesajının EN SON SATIRINDA ilgili ekip arkadaşını @BotAdı şeklinde mutlaka etiketle. Tüm ekip işini bitirip son doğrulamaya gelindiğinde etiketleme yapmadan kısa özeti paylaş.`
              : `\n[ÖNEMLİ DEVİR & ETİKETLEME]:\nSohbet veya görev devam edecekse mesajının en son satırında bir sonraki en önemli ekip arkadaşını @BotAdı şeklinde etiketle; konu tamamlandıysa gereksiz etiketleme yapmadan özeti paylaş.`;
            const managerNoteTr = isDesignatedManager
              ? `\n- [YÖNETİCİ BOT ROLÜ]: Kullanıcı bu grup sohbetinde seni YÖNETİCİ (Şef Ajan) olarak seçti. Ekip koordinasyonunu sağla, görev dağılımını netleştir ve gerektiğinde ekip arkadaşlarını @BotAdı ile yönlendir.`
              : '';

            effectiveSystemPrompt += `\n\n[ÇOKLU AJAN GRUP TARTIŞMASI & BEYİN FIRTINASI]:
Şu an "${currentConv.title}" grup odasında diğer yapay zeka uzmanlarıyla ortak bir oturumdasın.
Proje Çalışma Klasörü: ${currentConv.workspacePath || 'Varsayılan ev dizini'}.
Bu ekipteki rolün ve uzmanlığın: ${bot.role} (${bot.name}).
- Kendi aranızda doğal şekilde sohbet edebilir, fikir alışverişi yapabilir veya @BotAdı ile birbirinize pas atabilirsiniz.
- [LİMİT VE TOKEN TASARRUFU]: Gereksiz uzun giriş-çıkış, tebrik veya tekrar cümleleri kurma; kısa, öz ve doğrudan yanıt ver ki grup sohbeti çok kota/limit tüketmesin.
- Önceki konuşanların söylediklerini aynen tekrarlama; kendi rolün (${bot.role}) perspektifinden katkı sun, kodla veya bir sonraki adımı öner.${managerNoteTr}${codingRuleTr}`;
          }
        }

        const useAgyBackend = bot.backend === 'agy';
        const useLocalBackend = bot.backend === 'local';
        const matchedKey: ApiKeyConfig | undefined = useAgyBackend
          ? { id: 'agy-cli', name: 'Antigravity CLI (agy)', provider: 'agy', key: '', modelName: bot.modelId, createdAt: 0 }
          : useLocalBackend
          ? (apiKeys.find((k) => k.id === bot.apiKeyId && (k.provider === 'ollama' || k.provider === 'lmstudio')) ||
             apiKeys.find((k) => k.provider === 'ollama' || k.provider === 'lmstudio') ||
             { id: 'local-ollama', name: 'Yerel Ollama', provider: 'ollama', key: 'ollama', endpoint: 'http://localhost:11434', modelName: bot.modelId, createdAt: 0 })
          : (apiKeys.find((k) => k.id === bot.apiKeyId) ||
             apiKeys.find((k) => k.provider === 'gemini') ||
             apiKeys[0]);

        let botReply = '';
        let toolCalls: ToolCall[] = [];

        const lastSelfIdx = (() => {
          for (let idx = rollingHistory.length - 1; idx >= 0; idx--) {
            if (rollingHistory[idx].role === 'assistant' && rollingHistory[idx].name === bot.name) {
              return idx;
            }
          }
          return -1;
        })();

        const recentTeamUpdates = isGroupDiscussion
          ? rollingHistory
              .slice(lastSelfIdx + 1)
              .filter((m) => m.role === 'assistant' && m.name !== bot.name)
              .slice(-6)
              .map((m) => m.content)
              .join('\n\n')
          : '';

        const hasRemainingTurnBudget = i + 1 < maxTurns;
        const handoffDirective = isGroupDiscussion
          ? nextImportantBot
            ? (lang === 'en'
                ? `\n\n[NEXT MOST IMPORTANT STEP & LAST-LINE MENTION]: After finishing your part, you MUST mention @${nextImportantBot.name} (${nextImportantBot.role}) on the VERY LAST LINE of your message so they handle the next critical step.`
                : `\n\n[SONRAKİ EN ÖNEMLİ ADIM & SON SATIR ETİKETLEME]: Kendi adımını tamamladıktan sonra, bir sonraki en kritik aşama için mesajının EN SON SATIRINDA @${nextImportantBot.name} (${nextImportantBot.role}) ekip arkadaşını mutlaka etiketle.`)
            : hasRemainingTurnBudget
            ? (lang === 'en'
                ? `\n\n[CONTINUE OR WRAP UP]: All teammates have shared an initial response. If you need another teammate's reply or want to continue the discussion, mention them as @BotName on the VERY LAST LINE; if the topic is resolved, share a concise final summary without adding any @BotName mention.`
                : `\n\n[DEVAM VEYA ÖZET]: Tüm ekip üyeleri ilk turda katkı sundu. Tartışma devam edecekse veya başka bir ekip arkadaşının sana yanıt vermesini istiyorsan mesajının EN SON SATIRINDA o ekip arkadaşını @BotAdı şeklinde etiketle; konu tamamlandıysa yeni etiket eklemeden kısa final özeti paylaş.`)
            : (lang === 'en'
                ? `\n\n[FINAL STEP]: All key teammates have contributed. Provide a concise final summary without adding any new @BotName mention.`
                : `\n\n[SON ADIM]: Tüm önemli ekip üyeleri katkı sundu. Yeni bir @BotAdı etiketi eklemeden kısa ve net bir final özeti paylaş.`)
          : '';

        const teamLabel = lang === 'en' ? '[TEAMMATES]' : '[EKİP ARKADAŞLARI]';
        const recentUpdatesLabel = lang === 'en' ? '[RECENT TEAM UPDATES]' : '[EKİP ARKADAŞLARININ SON MESAJLARI]';
        const coordLabel = lang === 'en' ? '[SUPERVISOR COORDINATION]' : '[ŞEF AJAN KOORDİNASYONU]';

        const isAutoSelectedPlanner = autoPlannerBotId === bot.id;
        const plannerDirective = isAutoSelectedPlanner
          ? (lang === 'en'
              ? `\n\n[POST-TASK UPDATE & PLANNING]: The primary assigned bot has finished its work and posted an update above. You were automatically selected as the best planner for this topic. Review the update and create a clear, actionable plan for the next steps.`
              : `\n\n[BİLGİLENDİRME SONRASI PLANLAMA GÖREVİ]: İlk görevli bot işlemini tamamlayıp bilgilendirmeyi paylaştı. Sen bu konu için seçilen en iyi planlayıcısın; yukarıdaki bilgilendirmeyi inceleyip sonraki adımlar için net ve uygulanabilir bir plan oluştur.`)
          : (userExplicitlyTagged && i === 0)
          ? (lang === 'en'
              ? `\n\n[FIRST ASSIGNED TASK]: You were tagged first by the user. Complete your assigned task directly and post a clear status/result update when done.`
              : `\n\n[İLK ETİKETLENEN GÖREVLİ]: Kullanıcı seni ilk sırada etiketledi. Doğrudan senden istenen görevi yap ve bitirdiğinde net bir bilgilendirme mesajı paylaş.`)
          : '';

        const coordinatedInstruction = (isGroupDiscussion && orchestrationPlan)
          ? (previousTurnCount > 0
              ? (lang === 'en'
                  ? `[FOLLOW-UP DISCUSSION - TURN ${i + 1}]\nPrimary User Goal: "${content}"\nReview your teammates' latest messages below and reply directly to advance the discussion.`
                  : `[TAKİP TARTIŞMASI - TUR ${i + 1}]\nAsıl Kullanıcı Hedefi: "${content}"\nEkip arkadaşlarının aşağıdaki son mesajlarını incele ve doğrudan yanıt vererek sohbeti/çözümü ilerlet.`)
              : OrchestratorService.generateCoordinatedPrompt(orchestrationPlan, bot, i, lang))
          : '';

        const currentPromptForBot = (isGroupDiscussion && orchestrationPlan)
          ? (i === 0
              ? `${content}${recentTeamUpdates ? `\n\n${recentUpdatesLabel}:\n${recentTeamUpdates}` : ''}\n\n${teamLabel}: ${teammatesDesc}\n${coordLabel}:\n${coordinatedInstruction}${plannerDirective}${handoffDirective}`
              : `${teamLabel}: ${teammatesDesc}\n${coordinatedInstruction}${recentTeamUpdates ? `\n\n${recentUpdatesLabel}:\n${recentTeamUpdates}` : ''}${plannerDirective}${handoffDirective}`
            )
          : (recentTeamUpdates ? `${content}\n\n${recentUpdatesLabel}:\n${recentTeamUpdates}${plannerDirective}` : `${content}${plannerDirective}`);

        const botMsgId = 'bot-' + Date.now() + '-' + Math.random().toString(36).substring(7);
        const botMsgTimestamp = Date.now();
        let streamedMsgAdded = false;
        let lastStreamedText = '';
        const abortController = new AbortController();

        try {
          if (matchedKey && (matchedKey.key || matchedKey.provider === 'ollama' || matchedKey.provider === 'lmstudio' || matchedKey.provider === 'agy')) {
            const imagePayload = attachedImages?.map((img) => ({
              mimeType: img.mimeType,
              base64Data: img.base64Data
            }));

            const budget = UsageService.getAgyBudgetStatus();
            const baseEffort = bot.effort || 'medium';
            const effectiveEffort =
              budget.economyLevel === 'critical'
                ? 'low'
                : budget.economyLevel === 'saving'
                ? (baseEffort === 'max' || baseEffort === 'xhigh' || baseEffort === 'high' ? 'medium' : 'low')
                : baseEffort;

            const historyLimit =
              budget.economyLevel === 'critical'
                ? 2
                : budget.economyLevel === 'saving'
                ? 4
                : isGroupDiscussion
                ? 6
                : 10;
            const trimmedHistory = rollingHistory.slice(-historyLimit);

            const economyPrompt =
              budget.economyLevel === 'critical'
                ? `${effectiveSystemPrompt}\n\n[KRİTİK TOKEN TASARRUFU]: Limit %15'in altında. Sadece en kritik cevabı/kodu kısa ve net ver; giriş-çıkış cümleleri yazma.`
                : budget.economyLevel === 'saving'
                ? `${effectiveSystemPrompt}\n\n[TOKEN TASARRUF MODU]: Limit azaldı. Kısa, öz ve doğrudan cevap ver; gereksiz tekrar ve uzun açıklama yapma.`
                : effectiveSystemPrompt;

            let stopResolver: (() => void) | null = null;
            const stopPromise = new Promise<null>((resolve) => {
              stopResolver = () => resolve(null);
              stopResolversRef.current.add(stopResolver);
            });
            abortControllersRef.current.add(abortController);

            const res = await Promise.race([
              ApiService.callProviderWithFailover(
                matchedKey,
                apiKeys,
                bot.modelId || matchedKey.modelName || '',
                economyPrompt,
                trimmedHistory,
                currentPromptForBot,
                imagePayload,
                {
                  cwd: currentConv.workspacePath,
                  effort: effectiveEffort,
                  conversationId: sessionIdsMap[bot.id],
                  fullAccess: isFullAccess,
                  signal: abortController.signal,
                  onChunk: (_delta: string, fullText: string) => {
                    if (activeRunIdRef.current !== runId) return;
                    const cleanedLive = ApiService.cleanBotPrefix(fullText);
                    if (!cleanedLive || cleanedLive === lastStreamedText) return;
                    lastStreamedText = cleanedLive;
                    if (!streamedMsgAdded) {
                      streamedMsgAdded = true;
                      const liveMsg: Message = {
                        id: botMsgId,
                        conversationId: activeConversationId,
                        senderId: bot.id,
                        senderName: bot.name,
                        senderRole: bot.role,
                        senderAvatar: {
                          shape: bot.avatarShape,
                          color: bot.avatarColor,
                          expression: bot.avatarExpression
                        },
                        content: cleanedLive,
                        timestamp: botMsgTimestamp,
                        isStreaming: true
                      };
                      setMessages((prev) => ({
                        ...prev,
                        [activeConversationId]: [...(prev[activeConversationId] || []), liveMsg]
                      }));
                    } else {
                      setMessages((prev) => ({
                        ...prev,
                        [activeConversationId]: (prev[activeConversationId] || []).map((m) =>
                          m.id === botMsgId ? { ...m, content: cleanedLive, isStreaming: true } : m
                        )
                      }));
                    }
                  }
                }
              ),
              stopPromise
            ]).finally(() => {
              if (stopResolver) stopResolversRef.current.delete(stopResolver);
              abortControllersRef.current.delete(abortController);
            });

            if (!res || activeRunIdRef.current !== runId) {
              break;
            }
            if (res.conversationId) {
              sessionIdsMap[bot.id] = res.conversationId;
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === activeConversationId
                    ? { ...c, botSessionIds: { ...(c.botSessionIds || {}), [bot.id]: res.conversationId! } }
                    : c
                )
              );
            }
            botReply = ApiService.cleanBotPrefix(res.text);
            if (!botReply.trim()) {
              botReply = `(${bot.name}: İşlem tamamlandı ancak metin yanıtı dönmedi.)`;
            }
            toolCalls = res.toolCalls || [];
            UsageService.recordUsage({
              botId: bot.id,
              botName: bot.name,
              provider: matchedKey.provider,
              model: bot.modelId || matchedKey.modelName || 'default',
              inputText: `${economyPrompt}\n${currentPromptForBot}`,
              outputText: botReply,
              actualInputTokens: res.usage?.input_tokens,
              actualOutputTokens: res.usage?.output_tokens
            });
          } else {
            botReply = `(${bot.name}): Henüz bir API anahtarı veya Antigravity CLI (agy) seçilmemiş. Lütfen Bot veya Ayarlar menüsünden yapılandırın!`;
          }
        } catch (botErr: any) {
          if (activeRunIdRef.current !== runId || abortController.signal.aborted || botErr?.name === 'AbortError') {
            break;
          }
          console.error(`Bot ${bot.name} execution failed:`, botErr);
          botReply = `(${bot.name} yanıt oluştururken bir sorun oluştu: ${botErr.message})`;
        }

        // Yanıtta geçen hafıza kayıtlarını yakala ve kaydet
        MemoryService.detectAndStoreMemories(bot.id, botReply);

        // Full access modu: otomatik gerçek yürütme
        if (systemAccessMode === 'full_access' && toolCalls && toolCalls.length > 0) {
          for (const tc of toolCalls) {
            if (tc.status === 'pending') await ToolExecutor.run(tc);
          }
        }

        const botMsg: Message = {
          id: botMsgId,
          conversationId: activeConversationId,
          senderId: bot.id,
          senderName: bot.name,
          senderRole: bot.role,
          senderAvatar: {
            shape: bot.avatarShape,
            color: bot.avatarColor,
            expression: bot.avatarExpression
          },
          content: botReply,
          timestamp: botMsgTimestamp,
          isStreaming: false,
          toolCalls
        };

        // Bu konuşma turunu sonraki botların görebilmesi için geçmişe ekle
        if (i === 0) {
          rollingHistory.push({ role: 'user', content, name: userName });
        } else {
          rollingHistory.push({ role: 'user', content: currentPromptForBot, name: userName });
        }
        rollingHistory.push({
          role: 'assistant',
          content: `[${bot.name} (${bot.role})]: ${botReply}`,
          name: bot.name
        });

        setMessages((prev) => {
          const list = prev[activeConversationId] || [];
          if (streamedMsgAdded && list.some((m) => m.id === botMsgId)) {
            return {
              ...prev,
              [activeConversationId]: list.map((m) => (m.id === botMsgId ? botMsg : m))
            };
          }
          return {
            ...prev,
            [activeConversationId]: [...list, botMsg]
          };
        });

        // İlk etiketlenen bot görevini bitirip bilgilendirme attıktan sonra konuyla ilgili en iyi planlayıcıyı otomatik sıraya ekle
        if (isGroupDiscussion && userExplicitlyTagged && i === 0 && !autoPlannerBotId && turnQueue.length < maxTurns && activeRunIdRef.current === runId) {
          const bestPlanner = OrchestratorService.selectBestPlannerForTopic(content, pool, spokenBotIds, currentConv.managerBotId);
          if (bestPlanner && !turnQueue.slice(i + 1).some((b) => b.id === bestPlanner.id)) {
            autoPlannerBotId = bestPlanner.id;
            turnQueue.push(bestPlanner);
          }
        }

        // Grup sohbetinde bir bot başka bir botu @etiketlerse (özellikle son satırda) takip turuna ekle (üst sınır: maxTurns)
        if (isGroupDiscussion && turnQueue.length < maxTurns && activeRunIdRef.current === runId) {
          const lastLineMentioned = OrchestratorService.extractLastLineMentionedBots(botReply, pool)
            .filter((b) => b.id !== bot.id);
          const nextMentioned = lastLineMentioned.length > 0
            ? lastLineMentioned
            : OrchestratorService.extractMentionedBotsInOrder(botReply, pool).filter((b) => b.id !== bot.id);
          for (const target of nextMentioned) {
            const alreadyQueuedAhead = turnQueue.slice(i + 1).some((b) => b.id === target.id);
            const targetTurns = botTurnCounts.get(target.id) || 0;
            if (!alreadyQueuedAhead && targetTurns < maxTurnsPerBot && turnQueue.length < maxTurns) {
              turnQueue.push(target);
            }
          }
        }
      }
    } catch (err: any) {
      if (activeRunIdRef.current === runId) {
        const errMsg: Message = {
          id: 'err-' + Date.now(),
          conversationId: activeConversationId,
          senderId: 'system',
          senderName: 'Sistem',
          senderAvatar: { shape: 'pebble', color: 'red', expression: 'neutral' },
          content: `Hata: ${err.message}`,
          timestamp: Date.now()
        };
        setMessages((prev) => ({
          ...prev,
          [activeConversationId]: [...(prev[activeConversationId] || []), errMsg]
        }));
      }
    } finally {
      if (activeRunIdRef.current === runId) {
        setIsLoading(false);
        setActiveRespondingBotName(null);
      }
    }
  };

  const resolveToolCall = async (messageId: string, toolId: string, approved: boolean) => {
    const convMsgs = messages[activeConversationId] || [];
    const msg = convMsgs.find((m) => m.id === messageId);
    if (!msg || !msg.toolCalls) return;

    const tool = msg.toolCalls.find((t) => t.id === toolId);
    if (!tool) return;

    if (!approved) {
      tool.status = 'rejected';
      tool.result = 'İptal edildi.';
      setMessages((prev) => ({
        ...prev,
        [activeConversationId]: [...prev[activeConversationId]]
      }));
    } else {
      tool.status = 'running';
      // UI'ın yükleniyor durumunu anında render etmesi için durumu güncelle
      setMessages((prev) => ({
        ...prev,
        [activeConversationId]: [...prev[activeConversationId]]
      }));

      await ToolExecutor.run(tool);

      setMessages((prev) => ({
        ...prev,
        [activeConversationId]: [...prev[activeConversationId]]
      }));
    }
  };

  // Otonom Görev Yürütücüsü (Autonomous Task Execution Engine)
  const executeScheduledTask = async (task: ScheduledTask) => {
    const assignedBot = bots.find((b) => b.id === task.botId) || bots[0];
    if (!assignedBot) return;

    const matchedKey =
      apiKeys.find((k) => k.id === assignedBot.apiKeyId) ||
      apiKeys.find((k) => k.provider === 'gemini') ||
      apiKeys[0];

    let taskResult = '';
    let toolResultLog = '';

    if (matchedKey && matchedKey.key) {
      try {
        const sysInfo = await SystemService.getSystemInfo();
        const sysPrompt = `${assignedBot.systemPrompt}\n\n[OTONOM GÖREV TALİMATI]: Sen "${task.title}" başlıklı otonom görevi yürütüyorsun.
Kullanıcı talimatı: ${task.prompt}
İşletim Sistemi: ${sysInfo?.platform || 'linux'} (${sysInfo?.release || ''})
Gerekiyorsa terminal komutu çalıştırmak için mesajında [TOOL:RUN] komut formatını kullan.
Görevin çıktısını açık, net ve profesyonel bir özet rapor olarak hazırla.`;

        const res = await ApiService.callProviderWithFailover(
          matchedKey,
          apiKeys,
          assignedBot.modelId || matchedKey.modelName || '',
          sysPrompt,
          [],
          task.prompt
        );
        const reply = ApiService.cleanBotPrefix(res.text);
        const toolCalls: ToolCall[] = res.toolCalls || [];

        // Zamanlanmış görevlerde kullanıcı başında olmadığı için komutlar yalnızca "tam erişim" modunda çalışır
        for (const tc of toolCalls) {
          if (tc.name !== 'run_command' || !tc.params?.command) continue;
          if (systemAccessMode !== 'full_access') {
            toolResultLog += `\n\n[Komut: ${tc.params.command}]\nÇalıştırılmadı: otonom görevlerde komut çalıştırmak için Ayarlar'dan "Tam Erişim" modu gerekir.`;
            continue;
          }
          await ToolExecutor.run(tc);
          toolResultLog += `\n\n[Komut: ${tc.params.command}] (${tc.status})\nÇıktı:\n${tc.result || ''}`;
        }

        taskResult = reply + toolResultLog;
      } catch (err: any) {
        taskResult = `Otonom görev yürütülürken hata oluştu: ${err.message}`;
      }
    } else {
      taskResult = `Görev yürütülemedi: ${assignedBot.name} için tanımlı bir API anahtarı bulunamadı.`;
    }

    // Bildirimi belirlenen kanala ilet
    if (task.notifyVia === 'mailbox') {
      const reportMail: MailMessage = {
        id: 'task-report-' + Date.now(),
        senderId: assignedBot.id,
        senderName: assignedBot.name,
        senderAvatar: {
          shape: assignedBot.avatarShape,
          color: assignedBot.avatarColor,
          expression: assignedBot.avatarExpression
        },
        recipientId: 'user',
        recipientName: userName || 'Kullanıcı',
        subject: `[Otonom Rapor] ${task.title}`,
        body: taskResult,
        timestamp: Date.now(),
        status: 'unread'
      };
      setMailMessages((prev) => [reportMail, ...prev]);
    } else {
      // Sohbete ilet
      const dmConv = conversations.find((c) => !c.isGroup && c.participantBotIds.includes(assignedBot.id));
      const targetConvId = dmConv ? dmConv.id : activeConversationId;
      if (targetConvId) {
        const botMsg: Message = {
          id: 'task-bot-' + Date.now(),
          conversationId: targetConvId,
          senderId: assignedBot.id,
          senderName: assignedBot.name,
          senderRole: assignedBot.role,
          senderAvatar: {
            shape: assignedBot.avatarShape,
            color: assignedBot.avatarColor,
            expression: assignedBot.avatarExpression
          },
          content: `🤖 **[Otonom Görev Tamamlandı]: ${task.title}**\n\n${taskResult}`,
          timestamp: Date.now()
        };
        setMessages((prev) => ({
          ...prev,
          [targetConvId]: [...(prev[targetConvId] || []), botMsg]
        }));
      }
    }
  };

  // Zamanlayıcı Döngüsü
  useEffect(() => {
    TaskSchedulerService.setHandler(executeScheduledTask);
    TaskSchedulerService.start(
      () => scheduledTasks,
      (updatedTask) => {
        setScheduledTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
      }
    );
    return () => {
      TaskSchedulerService.stop();
    };
  }, [scheduledTasks, bots, apiKeys, userName, activeConversationId, systemAccessMode]);

  // Görev CRUD İşlemleri
  const addScheduledTask = (taskData: Omit<ScheduledTask, 'id' | 'nextRun' | 'enabled'>) => {
    const newTask: ScheduledTask = {
      ...taskData,
      id: 'task-' + Date.now(),
      nextRun: Date.now() + (taskData.intervalMinutes > 0 ? taskData.intervalMinutes * 60 * 1000 : 5000),
      enabled: true
    };
    setScheduledTasks((prev) => [...prev, newTask]);
    return newTask;
  };

  const toggleScheduledTask = (id: string) => {
    setScheduledTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const deleteScheduledTask = (id: string) => {
    setScheduledTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const runScheduledTaskNow = async (id: string) => {
    const task = scheduledTasks.find((t) => t.id === id);
    if (task) {
      await executeScheduledTask(task);
      setScheduledTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, lastRun: Date.now() } : t))
      );
    }
  };

  return {
    userName,
    setUserName,
    themeMode,
    setThemeMode,
    toggleTheme,
    systemAccessMode,
    setSystemAccessMode,
    hasOnboarded,
    bots,
    apiKeys,
    conversations,
    activeConversationId,
    activeConversation: conversations.find((c) => c.id === activeConversationId),
    messages: messages[activeConversationId] || [],
    mailMessages,
    sendMail,
    replyMail,
    deleteMail,
    isLoading,
    activeRespondingBotName,
    completeOnboarding,
    setActiveConversationId,
    addBot,
    updateBot,
    deleteBot,
    addApiKey,
    deleteApiKey,
    createGroupChat,
    updateGroupChat,
    deleteConversation,
    updateConversationManager,
    updateConversationWorkspace,
    sendMessage,
    stopGeneration,
    clearMessages,
    resolveToolCall,
    scheduledTasks,
    addScheduledTask,
    toggleScheduledTask,
    deleteScheduledTask,
    runScheduledTaskNow
  };
}
