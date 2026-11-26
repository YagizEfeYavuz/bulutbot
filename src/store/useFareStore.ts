import { useState, useEffect } from 'react';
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
import { SystemService } from '../services/systemService';
import { TaskSchedulerService } from '../services/taskSchedulerService';
import { MemoryService } from '../services/memoryService';
import { OrchestratorService } from '../services/orchestratorService';

const DEFAULT_INITIAL_BOT: Bot = {
  id: 'bot-1',
  name: 'Bulut Bot',
  role: 'Akıllı Asistan',
  systemPrompt: `Sen Bulut Bot adında bir yapay zeka asistanısın. Kullanıcıya nazik, doğrudan ve net çözümler sunarsın.`,
  avatarShape: 'cloud',
  avatarColor: 'blue',
  avatarExpression: 'happy',
  modelId: 'gemini-2.5-flash'
};

const DEFAULT_CONVERSATIONS: Conversation[] = [
  {
    id: 'dm-bot-1',
    title: 'Bulut Bot',
    isGroup: false,
    participantBotIds: ['bot-1'],
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
];

const INITIAL_MAILS: MailMessage[] = [
  {
    id: 'mail-1',
    senderId: 'bot-1',
    senderName: 'Bulut Bot',
    senderAvatar: { shape: 'cloud', color: 'blue', expression: 'happy' },
    recipientId: 'user',
    recipientName: 'Kullanıcı',
    subject: 'BulutBot Sistemine Hoş Geldiniz! 📬',
    body: `Selam,\n\nYeni bot odaklı komuta merkezine hoş geldin. Artık botlara doğrudan buradan mektup yazabilir, görev atayabilir ve yanıtlarını rapor formatında alabilirsin.\n\nİstediğin zaman sol menüden "Yeni İleti Yaz" diyerek bana veya diğer botlara yazabilirsin!\n\nSevgiler,\nBulut Bot`,
    timestamp: Date.now() - 3600000,
    status: 'read'
  }
];

/**
 * Safe JSON parser helper preventing unhandled crashes on corrupted localStorage data.
 */
export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return (parsed === null || parsed === undefined) ? fallback : (parsed as T);
  } catch (error) {
    console.error('Failed to parse localStorage data:', error);
    return fallback;
  }
}

export function useFareStore() {
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem('farebot_username') || '';
  });

  // Sistem kullanıcı adını otomatik tespit et (eğer kullanıcı önceden özel bir ad belirlemediyse)
  useEffect(() => {
    const saved = localStorage.getItem('farebot_username');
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
    return (localStorage.getItem('farebot_theme_mode') as ThemeMode) || 'dark';
  });

  const toggleTheme = () => {
    const nextTheme: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeModeState(nextTheme);
    localStorage.setItem('farebot_theme_mode', nextTheme);
  };

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem('farebot_theme_mode', mode);
  };

  // PC Erişim Modu (İzinli vs Her Şeye Erişimli)
  const [systemAccessMode, setSystemAccessModeState] = useState<SystemAccessMode>(() => {
    return (localStorage.getItem('farebot_system_access_mode') as SystemAccessMode) || 'permission_required';
  });

  const setSystemAccessMode = (mode: SystemAccessMode) => {
    setSystemAccessModeState(mode);
    localStorage.setItem('farebot_system_access_mode', mode);
  };

  const [hasOnboarded, setHasOnboarded] = useState<boolean>(() => {
    return localStorage.getItem('farebot_onboarded') === 'true';
  });

  // Bot listesi yönetimi
  const [bots, setBots] = useState<Bot[]>(() => {
    return safeJsonParse<Bot[]>(localStorage.getItem('farebot_bots'), [DEFAULT_INITIAL_BOT]);
  });

  const [apiKeys, setApiKeys] = useState<ApiKeyConfig[]>(() => {
    return safeJsonParse<ApiKeyConfig[]>(localStorage.getItem('farebot_api_keys'), []);
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    return safeJsonParse<Conversation[]>(localStorage.getItem('farebot_conversations'), DEFAULT_CONVERSATIONS);
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    return conversations[0]?.id || 'dm-bot-1';
  });

  const [messages, setMessages] = useState<Record<string, Message[]>>(() => {
    return safeJsonParse<Record<string, Message[]>>(localStorage.getItem('farebot_messages'), {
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
    return safeJsonParse<MailMessage[]>(localStorage.getItem('farebot_mail_messages'), INITIAL_MAILS);
  });

  // Otonom Görevler (Scheduled Tasks)
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(() => {
    return safeJsonParse<ScheduledTask[]>(localStorage.getItem('farebot_scheduled_tasks'), []);
  });

  const [isLoading, setIsLoading] = useState(false);
  const [activeRespondingBotName, setActiveRespondingBotName] = useState<string | null>(null);

  // Yerel depolama senkronizasyonları
  useEffect(() => {
    localStorage.setItem('farebot_username', userName);
  }, [userName]);

  useEffect(() => {
    localStorage.setItem('farebot_onboarded', hasOnboarded ? 'true' : 'false');
  }, [hasOnboarded]);

  useEffect(() => {
    localStorage.setItem('farebot_bots', JSON.stringify(bots));
  }, [bots]);

  useEffect(() => {
    localStorage.setItem('farebot_api_keys', JSON.stringify(apiKeys));
  }, [apiKeys]);

  useEffect(() => {
    localStorage.setItem('farebot_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    localStorage.setItem('farebot_messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('farebot_mail_messages', JSON.stringify(mailMessages));
  }, [mailMessages]);

  useEffect(() => {
    localStorage.setItem('farebot_scheduled_tasks', JSON.stringify(scheduledTasks));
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
    localStorage.setItem('farebot_username', finalUserName);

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

      if (matchedKey && matchedKey.key) {
        const mailPrompt = `[POSTA KUTUSU - RESMİ İLETİ / RAPOR]\nKullanıcı ${userName} sana bir mektup/talimat gönderdi.\nKonu: ${data.subject}\nİçerik: ${data.body}\n\nLütfen bir e-posta / rapor formatında profesyonel, net ve eyleme dönük bir yanıt hazırla. Başlığa bot adını veya köşeli parantez ekleme.`;

        if (matchedKey.provider === 'gemini') {
          const res = await ApiService.callGemini(
            matchedKey.key,
            targetBot?.modelId || 'gemini-3.8-flash',
            targetBot?.systemPrompt || '',
            [],
            mailPrompt
          );
          replyText = ApiService.cleanBotPrefix(res.text);
        } else if (matchedKey.provider === 'ollama') {
          const res = await ApiService.callOllama(
            matchedKey.endpoint || 'http://localhost:11434',
            targetBot?.modelId || 'llama3:latest',
            targetBot?.systemPrompt || '',
            [],
            mailPrompt
          );
          replyText = ApiService.cleanBotPrefix(res.text);
        } else {
          const res = await ApiService.callOpenAICompatible(
            matchedKey.key,
            matchedKey.endpoint || '',
            targetBot?.modelId || 'gpt-4o-mini',
            targetBot?.systemPrompt || '',
            [],
            mailPrompt
          );
          replyText = ApiService.cleanBotPrefix(res.text);
        }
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
  const createGroupChat = (title: string, participantBotIds: string[]) => {
    const newConv: Conversation = {
      id: 'group-' + Date.now(),
      title,
      isGroup: true,
      participantBotIds,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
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

      if (!currentConv.isGroup) {
        const singleBot = bots.find((b) => b.id === currentConv.participantBotIds[0]);
        if (singleBot) respondingBots = [singleBot];
      } else {
        const mentioned = bots.filter((b) => content.toLowerCase().includes(`@${b.name.toLowerCase()}`));
        if (mentioned.length > 0) {
          respondingBots = mentioned;
          isGroupDiscussion = mentioned.length > 1;
        } else {
          // @ atılmazsa gruptaki tüm katılımcı botlar sırayla konuşur ve birbirlerine yanıt verir
          const groupBots = bots.filter((b) => currentConv.participantBotIds.includes(b.id));
          respondingBots = groupBots.length > 0 ? groupBots : (bots.length > 0 ? [bots[0]] : []);
          isGroupDiscussion = respondingBots.length > 1;
        }
      }

      let sysInfo: any = null;
      try {
        sysInfo = await SystemService.getSystemInfo();
      } catch (err) {
        console.warn('System info detection failed:', err);
      }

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
        ? OrchestratorService.decomposeTask(content, respondingBots)
        : null;

      for (let i = 0; i < respondingBots.length; i++) {
        const bot = respondingBots[i];
        setActiveRespondingBotName(bot.name);

        const isFullAccess = systemAccessMode === 'full_access';
        let effectiveSystemPrompt = bot.systemPrompt;
        effectiveSystemPrompt += `\n\n[SİSTEM & ÇALIŞMA ORTAMI]:
Sen kullanıcının yerel ${platformName} bilgisayarında (${platformDesc}) çalışan BulutBot otonom yapay zeka asistanısın.
Kullanıcı adı: ${userName}
İşletim Sistemi: ${platformDesc}
Hostname: ${osHostname}
PC Erişim Yetkisi: ${isFullAccess ? 'HER ŞEYE ERİŞİMLİ (Tam Yetki)' : 'İZİNLİ (Kullanıcı Onayı Gerekir)'}.

[PC & TERMİNAL YETENEKLERİ]:
Kullanıcı bilgisayarına erişimin olup olmadığını sorduğunda veya dosya, dizin, süreç, sistem bilgisi veya komut istediğinde ASLA "ben bulut tabanlı yapay zekayım erişimim yok" DEME.
Doğrudan kullanıcının bilgisayarına erişimin var ve komutları çalıştırabilirsin.
${sysInfo?.platform === 'win32'
  ? `PowerShell / Windows komutu çalıştırmak istediğinde mesajında şu formatı kullan:
[TOOL:RUN] calistirilacak_komut
Örnekler:
- PC erişimini doğrulamak veya donanım/sistem bilgisi vermek için: [TOOL:RUN] systeminfo
- Dizin listelemek için: [TOOL:RUN] dir
- Dosya okumak için: [TOOL:RUN] Get-Content dosya_yolu`
  : `Terminal/bash komutu çalıştırmak istediğinde mesajında şu formatı kullan:
[TOOL:RUN] calistirilacak_komut
Örnekler:
- PC erişimini doğrulamak veya donanım/sistem bilgisi vermek için: [TOOL:RUN] uname -a
- Dizin listelemek için: [TOOL:RUN] ls -la
- Bellek ve disk için: [TOOL:RUN] free -m && df -h
- Dosya okumak için: [TOOL:RUN] cat dosya_yolu`}

[KALICI BELLEK YETENEĞİ]:
Kullanıcının önemli tercihlerini, proje bilgilerini veya unutulmaması gereken kritik olguları gelecekte hatırlamak için mesajında şu formatı kullanabilirsin:
[TOOL:REMEMBER] {"key": "konu_veya_tercih", "content": "hatirlanacak_bilgi", "category": "fact"}

[ÇIKTI FORMATI]:
Mesajının başına ASLA adını veya '[${bot.name}]:' gibi bir ön ek yazma. Doğrudan cevabını ilet.`;

        // Botun hafızasındaki ilgili bilgileri bağlama enjekte et
        const memoryContext = MemoryService.formatMemoryPrompt(bot.id, content);
        if (memoryContext) {
          effectiveSystemPrompt += `\n\n${memoryContext}`;
        }

        if (isGroupDiscussion) {
          effectiveSystemPrompt += `\n\n[ÇOKLU AJAN GRUP TARTIŞMASI & BEYİN FIRTINASI]:
Şu an "${currentConv.title}" grup odasında diğer yapay zeka uzmanlarıyla ortak bir oturumdasın.
Bu ekipteki rolün ve uzmanlığın: ${bot.role} (${bot.name}).
Senden önceki uzmanların analizlerini, önerilerini ve tespitlerini değerlendir.
Önceki konuşanların söylediklerini aynen tekrarlama; kendi rolün (${bot.role}) perspektifinden katkı sun, eksikleri tamamla, yapıcı eleştiri yap veya bir sonraki adımı öner.
Doğrudan ekibe ve kullanıcıya hitap et.`;
        }

        const matchedKey =
          apiKeys.find((k) => k.id === bot.apiKeyId) ||
          apiKeys.find((k) => k.provider === 'gemini') ||
          apiKeys[0];

        let botReply = '';
        let toolCalls: ToolCall[] = [];

        const currentPromptForBot = (isGroupDiscussion && orchestrationPlan)
          ? (i === 0
              ? `${content}\n\n[ŞEF AJAN KOORDİNASYONU]:\n${OrchestratorService.generateCoordinatedPrompt(orchestrationPlan, bot, i)}`
              : OrchestratorService.generateCoordinatedPrompt(orchestrationPlan, bot, i)
            )
          : content;

        try {
          if (matchedKey && matchedKey.key) {
            const imagePayload = attachedImages?.map((img) => ({
              mimeType: img.mimeType,
              base64Data: img.base64Data
            }));

            if (matchedKey.provider === 'gemini') {
              const res = await ApiService.callGemini(
                matchedKey.key,
                bot.modelId || 'gemini-3.8-flash',
                effectiveSystemPrompt,
                rollingHistory,
                currentPromptForBot,
                imagePayload
              );
              botReply = ApiService.cleanBotPrefix(res.text);
              toolCalls = res.toolCalls || [];
            } else if (matchedKey.provider === 'ollama') {
              const res = await ApiService.callOllama(
                matchedKey.endpoint || 'http://localhost:11434',
                bot.modelId || 'llama3:latest',
                effectiveSystemPrompt,
                rollingHistory,
                currentPromptForBot,
                imagePayload
              );
              botReply = ApiService.cleanBotPrefix(res.text);
              toolCalls = res.toolCalls || [];
            } else {
              const res = await ApiService.callOpenAICompatible(
                matchedKey.key,
                matchedKey.endpoint || '',
                bot.modelId || 'gpt-4o-mini',
                effectiveSystemPrompt,
                rollingHistory,
                currentPromptForBot,
                imagePayload
              );
              botReply = ApiService.cleanBotPrefix(res.text);
              toolCalls = res.toolCalls || [];
            }
          } else {
            botReply = `(${bot.name}): Henüz bir API anahtarı eklenmemiş. Lütfen Ayarlar menüsünden Google Gemini veya OpenAI API anahtarınızı tanımlayın!`;
          }
        } catch (botErr: any) {
          console.error(`Bot ${bot.name} execution failed:`, botErr);
          botReply = `(${bot.name} yanıt oluştururken bir sorun oluştu: ${botErr.message})`;
        }

        // Yanıtta geçen hafıza kayıtlarını yakala ve kaydet
        MemoryService.detectAndStoreMemories(bot.id, botReply);

        // Full access modu: otomatik gerçek yürütme
        if (systemAccessMode === 'full_access' && toolCalls && toolCalls.length > 0) {
          for (const tc of toolCalls) {
            tc.status = 'running';
            if (tc.name === 'run_command') {
              try {
                const cmdRes = await SystemService.execCommand(tc.params?.command || '');
                tc.stdout = cmdRes.stdout || '';
                tc.stderr = cmdRes.stderr || '';
                tc.exitCode = cmdRes.code;
                tc.result = cmdRes.stdout || cmdRes.stderr || '(Komut başarıyla yürütüldü, çıktı yok)';
                tc.status = 'completed';
              } catch (err: any) {
                tc.status = 'failed';
                tc.stderr = err.message || 'Bilinmeyen hata';
                tc.result = `Hata: ${err.message || 'Komut yürütülemedi'}`;
              }
            } else {
              try {
                const mcpRes = await McpService.callTool(tc.name, tc.params);
                tc.status = 'completed';
                tc.result = mcpRes.success
                  ? `[Tam Yetkili Erişim]: MCP (${mcpRes.result.server}) üzerinden yürütüldü.`
                  : mcpRes.error;
              } catch (err: any) {
                tc.status = 'failed';
                tc.result = `MCP Hatası: ${err.message || 'Bağlantı hatası'}`;
              }
            }
          }
        }

        const botMsg: Message = {
          id: 'bot-' + Date.now() + '-' + Math.random().toString(36).substring(7),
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
          timestamp: Date.now(),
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

        setMessages((prev) => ({
          ...prev,
          [activeConversationId]: [...(prev[activeConversationId] || []), botMsg]
        }));
      }
    } catch (err: any) {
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
    } finally {
      setIsLoading(false);
      setActiveRespondingBotName(null);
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

      if (tool.name === 'run_command') {
        try {
          const cmdRes = await SystemService.execCommand(tool.params?.command || '');
          tool.stdout = cmdRes.stdout || '';
          tool.stderr = cmdRes.stderr || '';
          tool.exitCode = cmdRes.code;
          tool.result = cmdRes.stdout || cmdRes.stderr || '(Komut başarıyla yürütüldü, çıktı yok)';
          tool.status = 'completed';
        } catch (err: any) {
          tool.status = 'failed';
          tool.stderr = err.message || 'Bilinmeyen sistem hatası';
          tool.result = `Yürütme hatası: ${err.message || 'Bilinmeyen hata'}`;
        }
      } else {
        try {
          const mcpRes = await McpService.callTool(tool.name, tool.params);
          if (mcpRes.success) {
            tool.status = 'completed';
            tool.result = `MCP Protokolü (${mcpRes.result.server}) üzerinden yürütüldü.`;
          } else {
            tool.status = 'failed';
            tool.result = mcpRes.error || 'İşlem başarısız oldu.';
          }
        } catch (err: any) {
          tool.status = 'failed';
          tool.result = `MCP Hatası: ${err.message || 'Bağlantı hatası'}`;
        }
      }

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

        let reply = '';
        let toolCalls: ToolCall[] = [];

        if (matchedKey.provider === 'gemini') {
          const res = await ApiService.callGemini(
            matchedKey.key,
            assignedBot.modelId || 'gemini-1.5-flash',
            sysPrompt,
            [],
            task.prompt
          );
          reply = ApiService.cleanBotPrefix(res.text);
          toolCalls = res.toolCalls || [];
        } else {
          const res = await ApiService.callOpenAICompatible(
            matchedKey.key,
            matchedKey.endpoint || '',
            assignedBot.modelId || 'gpt-4o-mini',
            sysPrompt,
            [],
            task.prompt
          );
          reply = ApiService.cleanBotPrefix(res.text);
          toolCalls = res.toolCalls || [];
        }

        // Eğer tool çağrıları varsa otonom olarak çalıştır
        if (toolCalls.length > 0) {
          for (const tc of toolCalls) {
            if (tc.name === 'run_command' && tc.params?.command) {
              try {
                const cmdRes = await SystemService.execCommand(tc.params.command);
                toolResultLog += `\n\n[Komut: ${tc.params.command}]\nÇıktı:\n${cmdRes.stdout || cmdRes.stderr || '(Başarılı)'}`;
              } catch (e: any) {
                toolResultLog += `\n\n[Komut: ${tc.params.command}] Hata: ${e.message}`;
              }
            }
          }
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
  }, [scheduledTasks, bots, apiKeys, userName, activeConversationId]);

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
    sendMessage,
    clearMessages,
    resolveToolCall,
    scheduledTasks,
    addScheduledTask,
    toggleScheduledTask,
    deleteScheduledTask,
    runScheduledTaskNow
  };
}
