import React, { useState, useRef, useEffect } from 'react';
import { Conversation, Message, Bot, ToolCall, SystemAccessMode, ThemeMode, AttachedImage, EffortLevel, AgyUsageGroup } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { useAttachments, useSpeechDictation } from './chat/hooks';
import { ToolCallList } from './chat/ToolCallList';
import { AnimatedBotMessage, CodeBlockRenderer, TextRenderer, parseMarkdownBlocks } from './chat/MessageContent';
import { EmbeddedBrowser } from './EmbeddedBrowser';
import { SystemService } from '../services/systemService';
import { ApiService } from '../services/apiService';
import { UsageService } from '../services/usageService';
import { OrchestratorService } from '../services/orchestratorService';
import { SpeechService } from '../services/speechService';
import { safeJsonParse } from '../store/useBulutStore';
import { useTranslation } from '../i18n/I18nContext';
import {
  Send,
  Plus,
  Monitor,
  Terminal,
  GitBranch,
  Mail,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Search,
  Shield,
  Zap,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Trash2,
  Paperclip,
  Image as ImageIcon,
  ArrowRight,
  Copy,
  Download,
  Users,
  Sparkles,
  FileText,
  Activity,
  Cpu,
  Server,
  AlertTriangle,
  RotateCcw,
  FolderOpen,
  Square,
  Crown
} from 'lucide-react';

interface ChatAreaProps {
  conversation?: Conversation;
  bots: Bot[];
  messages: Message[];
  isLoading: boolean;
  activeRespondingBotName?: string | null;
  themeMode?: ThemeMode;
  systemAccessMode?: SystemAccessMode;
  onUpdateSystemAccessMode?: (mode: SystemAccessMode) => void;
  onSendMessage: (text: string, images?: AttachedImage[]) => void;
  onStopGeneration?: () => void;
  onClearMessages?: (conversationId?: string) => void;
  onResolveTool: (messageId: string, toolId: string, approved: boolean) => void;
  onOpenNewBotModal: () => void;
  onEditBot?: (bot: Bot) => void;
  onUpdateBotModel?: (botId: string, modelId: string) => void;
  onUpdateBotEffort?: (botId: string, effort: EffortLevel) => void;
  onUpdateWorkspacePath?: (conversationId: string, workspacePath: string) => void;
  onUpdateGroupManager?: (conversationId: string, managerBotId?: string) => void;
  onOpenMailbox?: () => void;
  onSelectConversation?: (id: string) => void;
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  conversation,
  bots,
  messages,
  isLoading,
  activeRespondingBotName,
  themeMode = 'dark',
  systemAccessMode = 'permission_required',
  onUpdateSystemAccessMode,
  onSendMessage,
  onStopGeneration,
  onClearMessages,
  onResolveTool,
  onOpenNewBotModal,
  onEditBot,
  onUpdateBotModel,
  onUpdateBotEffort,
  onUpdateWorkspacePath,
  onUpdateGroupManager,
  onOpenMailbox,
  onSelectConversation
}) => {
  const { t, language } = useTranslation();
  const [input, setInput] = useState('');
  const [isChatSearchOpen, setIsChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const handleToggleSpeak = (msgId: string, text: string) => {
    if (speakingMsgId === msgId) {
      SpeechService.stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msgId);
    SpeechService.speak(text, language === 'en' ? 'en' : 'tr', () => {
      setSpeakingMsgId((prev) => (prev === msgId ? null : prev));
    });
  };
  const [showMentions, setShowMentions] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [agyQuotaGroups, setAgyQuotaGroups] = useState<AgyUsageGroup[]>(() => UsageService.getAgyLiveQuota());
  const [showAccessPicker, setShowAccessPicker] = useState(false);
  const [showBotPicker, setShowBotPicker] = useState(false);
  const [showManagerPicker, setShowManagerPicker] = useState(false);
  const [selectedPickerBotId, setSelectedPickerBotId] = useState<string | null>(null);
  const [showBrowser, setShowBrowser] = useState(false);
  const [browserQuery, setBrowserQuery] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [liveModels, setLiveModels] = useState<{ id: string; label: string; desc?: string }[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showSysInfo, setShowSysInfo] = useState(false);
  const [sysData, setSysData] = useState<any>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2500);
  };

  const {
    attachedImages, setAttachedImages, attachedDocs, setAttachedDocs,
    handleDocFiles, removeDoc, handleImageFiles, removeImage
  } = useAttachments(showToast);
  const { isListening, toggleSpeechRecognition } = useSpeechDictation({
    language,
    t,
    onNotify: showToast,
    onTranscript: (transcript) => setInput((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript))
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);


  const fetchSysInfo = async () => {
    try {
      if (typeof window !== 'undefined' && window.bulutbotAPI?.getSystemInfo) {
        const info = await window.bulutbotAPI.getSystemInfo();
        setSysData(info);
      } else {
        const info = await SystemService.getSystemInfo();
        setSysData(info);
      }
    } catch (e) {
      console.error('Sys info error:', e);
    }
  };

  useEffect(() => {
    fetchSysInfo();
  }, []);

  const formatPlatformBadge = (info: any) => {
    if (!info || !info.platform) return 'System';
    const osName =
      info.platform === 'win32'
        ? 'Windows'
        : info.platform === 'darwin'
        ? 'macOS'
        : info.platform === 'linux'
        ? 'Linux'
        : info.platform;
    const rel = info.release ? ` ${info.release.split('-')[0]}` : '';
    return `${osName}${rel}`.trim();
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelPickerRef = useRef<HTMLDivElement>(null);
  const accessPickerRef = useRef<HTMLDivElement>(null);
  const botPickerRef = useRef<HTMLDivElement>(null);
  const managerPickerRef = useRef<HTMLDivElement>(null);

  const isLight = themeMode === 'light';
  const activeBot = bots.find((b) => conversation?.participantBotIds.includes(b.id)) || bots[0];
  const groupBots = conversation?.isGroup
    ? bots.filter((b) => conversation.participantBotIds.includes(b.id))
    : [];
  const currentGroupManager = conversation?.managerBotId
    ? (groupBots.find((b) => b.id === conversation.managerBotId) || bots.find((b) => b.id === conversation.managerBotId))
    : undefined;
  const pickerTargetBot = conversation?.isGroup && groupBots.length > 0
    ? (groupBots.find((b) => b.id === selectedPickerBotId) || groupBots[0])
    : activeBot;

  // Canlı Model Listesi Çekme
  const fetchLiveModels = async () => {
    setIsFetchingModels(true);
    try {
      const keys = safeJsonParse<any[]>(localStorage.getItem('bulutbot_api_keys'), []);
      const llmProviders = ['gemini', 'anthropic', 'openai', 'groq', 'openrouter', 'ollama', 'lmstudio'];
      let list: { id: string; label: string; desc?: string }[] = [];

      const hasAgyBot = pickerTargetBot?.backend === 'agy' || groupBots.some((b) => b.backend === 'agy');
      if (hasAgyBot) {
        try {
          const agyList = await ApiService.fetchAgyModels();
          list = list.concat(agyList.map((m) => ({ id: m.id, label: m.name || m.id, desc: m.description || 'Antigravity CLI (agy)' })));
        } catch {
          // agy listesi alınamazsa devam et
        }
      }

      for (const k of keys) {
        if (!llmProviders.includes(k.provider)) continue;
        const isLocal = k.provider === 'ollama' || k.provider === 'lmstudio';
        if (!k.key && !isLocal) continue;
        try {
          const models = await ApiService.fetchProviderModels(k.provider, k.key || '', k.endpoint);
          list = list.concat(models.map((m) => ({ id: m.id, label: m.id, desc: m.description || m.name })));
        } catch {
          // Tek bir sağlayıcı başarısız olursa diğerlerinden çekmeye devam et
        }
      }

      if (list.length > 0) {
        setLiveModels(list);
      }
    } catch (err) {
      console.warn('Canlı model listesi çekilemedi:', err);
    } finally {
      setIsFetchingModels(false);
    }
  };

  useEffect(() => {
    if (showModelPicker) {
      if (liveModels.length === 0) {
        fetchLiveModels();
      }
      ApiService.fetchAgyUsage()
        .then((groups) => {
          if (groups.length > 0) {
            UsageService.setAgyLiveQuota(groups);
            setAgyQuotaGroups(groups);
          }
        })
        .catch(() => {});
    }
  }, [showModelPicker]);

  const defaultModelsList = [
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash', desc: 'En Yeni Hızlı Flash' },
    { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro', desc: 'İleri Seviye Akıl Yürütme' },
    { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash', desc: 'Hızlı Genel Model' },
    { id: 'gemini-1.5-pro', label: 'gemini-1.5-pro', desc: 'Geniş Bağlam Penceresi' },
    { id: 'gpt-4o', label: 'gpt-4o', desc: 'OpenAI Çok Modlu Amiral Gemisi' },
    { id: 'gpt-4o-mini', label: 'gpt-4o-mini', desc: 'Hafif OpenAI Modeli' },
    { id: 'deepseek-chat', label: 'deepseek-chat', desc: 'DeepSeek Chat' }
  ];

  const sourceModels = liveModels.length > 0 ? liveModels : defaultModelsList;
  const displayModels = sourceModels.filter(
    (m) =>
      m.id.toLowerCase().includes(modelSearch.toLowerCase()) ||
      (m.desc && m.desc.toLowerCase().includes(modelSearch.toLowerCase()))
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target as Node)) {
        setShowModelPicker(false);
      }
      if (accessPickerRef.current && !accessPickerRef.current.contains(e.target as Node)) {
        setShowAccessPicker(false);
      }
      if (botPickerRef.current && !botPickerRef.current.contains(e.target as Node)) {
        setShowBotPicker(false);
      }
      if (managerPickerRef.current && !managerPickerRef.current.contains(e.target as Node)) {
        setShowManagerPicker(false);
      }
    };
    if (showModelPicker || showAccessPicker || showBotPicker || showManagerPicker) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showModelPicker, showAccessPicker, showBotPicker, showManagerPicker]);

  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowBotPicker((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, []);

  const formatModelName = (id: string) => {
    if (!id) return t('chat.modelSelect');
    if (id.includes('gemini-3.8-flash')) return 'Gemini 3.8 Flash';
    if (id.includes('gemini-2.0-flash')) return 'Gemini 2.0 Flash';
    if (id.includes('gemini-1.5-flash')) return 'Gemini 1.5 Flash';
    if (id.includes('gpt-4o-mini')) return 'GPT-4o Mini';
    return id.replace(/^models\//, '');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = input.trim();
    let finalPrompt = trimmed;
    if (attachedDocs.length > 0) {
      const docsContext = attachedDocs
        .map((d) => `\n[EKLENEN DOKÜMAN / DOSYA: ${d.name}]\n\`\`\`\n${d.content}\n\`\`\``)
        .join('\n');
      finalPrompt = finalPrompt ? `${finalPrompt}\n\n${docsContext}` : docsContext;
    }

    if ((!finalPrompt && attachedImages.length === 0) || isLoading) return;

    // Hızlı Slash Komutları
    const lower = trimmed.toLowerCase();
    if (lower === '/temizle' || lower === '/clear') {
      if (onClearMessages) onClearMessages(conversation?.id);
      setInput('');
      setAttachedImages([]);
      setAttachedDocs([]);
      showToast(t('chat.chatCleared') || 'Sohbet temizlendi.');
      return;
    }
    if (lower === '/indir' || lower === '/export') {
      handleExportChat();
      setInput('');
      return;
    }
    if (lower === '/sistem' || lower === '/system') {
      setShowSysInfo(true);
      setInput('');
      return;
    }
    if (lower === '/yardim' || lower === '/help') {
      showToast(t('chat.slashHelp'));
      setInput('');
      return;
    }

    onSendMessage(finalPrompt, attachedImages.length > 0 ? attachedImages : undefined);
    setInput('');
    setAttachedImages([]);
    setAttachedDocs([]);
    setShowMentions(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);

    if (val.endsWith('@')) {
      setShowMentions(true);
    } else if (!val.includes('@')) {
      setShowMentions(false);
    }

    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 180) + 'px';
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      handleImageFiles(files);
      showToast(t('chat.imageAttached'));
    }
  };

  const insertMention = (botName: string) => {
    const atIndex = input.lastIndexOf('@');
    const newText = input.slice(0, atIndex) + `@${botName} `;
    setInput(newText);
    setShowMentions(false);
    textareaRef.current?.focus();
  };

  const handleModelSelect = (mId: string) => {
    if (pickerTargetBot && onUpdateBotModel) {
      onUpdateBotModel(pickerTargetBot.id, mId);
    }
    if (!conversation?.isGroup || groupBots.length <= 1) {
      setShowModelPicker(false);
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    const title = conversation?.isGroup ? conversation.title : activeBot?.name || 'BulutBot_Chat';
    const localeStr = language === 'tr' ? 'tr-TR' : 'en-US';
    let md = `# ${t('chat.exportTitle', { title })}\n${t('chat.exportDate', { date: new Date().toLocaleString(localeStr) })}\n\n---\n\n`;
    messages.forEach((m) => {
      const sender = m.senderId === 'user' ? t('common.user') : m.senderName;
      const time = new Date(m.timestamp).toLocaleTimeString(localeStr);
      md += `### ${sender} (${time})\n\n${m.content}\n\n---\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '_')}_chat.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const quickPrompts = [
    { text: t('chat.quickWebSearch'), action: () => setShowBrowser(true) },
    { text: t('chat.quickCodePrompt'), action: () => onSendMessage(t('chat.quickCodeMessage')) },
    { text: t('chat.quickMailPrompt'), action: () => onOpenMailbox && onOpenMailbox() },
    { text: t('chat.quickNewBotPrompt'), action: () => onOpenNewBotModal() }
  ];

  const slashCommands = [
    {
      cmd: '/plan',
      desc: 'Çoklu ajanlar için görev dağıtım planı oluşturur',
      action: () => {
        const targetBots = conversation?.participantBotIds
          ? bots.filter((b) => conversation.participantBotIds.includes(b.id))
          : bots;
        const currentGoal = input.replace(/^\/plan\s*/i, '').trim() || 'Genel Proje Geliştirme ve Test Süreci';
        const plan = OrchestratorService.decomposeTask(
          currentGoal,
          targetBots.length > 0 ? targetBots : bots,
          language === 'en' ? 'en' : 'tr',
          conversation?.managerBotId
        );
        const planMd = OrchestratorService.formatPlanMarkdown(plan);
        onSendMessage(planMd);
        setInput('');
      }
    },
    {
      cmd: t('chat.slashClear'),
      desc: t('chat.slashClearDesc'),
      action: () => {
        if (onClearMessages) onClearMessages(conversation?.id);
        setInput('');
        setAttachedImages([]);
        showToast(t('chat.chatCleared'));
      }
    },
    {
      cmd: t('chat.slashExport'),
      desc: t('chat.slashExportDesc'),
      action: () => {
        handleExportChat();
        setInput('');
      }
    },
    {
      cmd: t('chat.slashSystem'),
      desc: t('chat.slashSystemDesc'),
      action: () => {
        setShowSysInfo(true);
        setInput('');
      }
    },
    {
      cmd: t('chat.slashHelpCmd'),
      desc: t('chat.slashHelpDesc'),
      action: () => {
        showToast(t('chat.slashHelp'));
        setInput('');
      }
    }
  ];

  return (
    <div
      className={`flex-1 flex h-full overflow-hidden relative ${
        isLight ? 'bg-white text-neutral-900' : 'bg-[#070709] text-neutral-200'
      }`}
    >
      <main className="flex-1 flex flex-col h-full relative select-none overflow-hidden">
        {/* ÜST BAŞLIK ÇUBUĞU */}
        <header
          className={`h-12 px-6 border-b flex items-center justify-between shrink-0 z-20 backdrop-blur-md ${
            isLight
              ? 'bg-white/90 border-neutral-200'
              : 'bg-[#09090c]/90 border-white/[0.06]'
          }`}
        >
          {/* SOL: SOHBET TİPİ VE GRUP YÖNETİCİSİ SEÇİCİ */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-neutral-400">
              {conversation?.isGroup ? t('chat.groupRoom') : t('chat.directChannel')}
            </span>

            {conversation?.isGroup && onUpdateGroupManager && (
              <div className="relative" ref={managerPickerRef}>
                <button
                  type="button"
                  onClick={() => setShowManagerPicker(!showManagerPicker)}
                  title={t('group.managerLabel')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] transition-all cursor-pointer ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                      : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/25 text-amber-300'
                  }`}
                >
                  <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="font-medium truncate max-w-[130px]">
                    {t('group.managerBadge')}: {currentGroupManager ? currentGroupManager.name : t('group.managerAuto')}
                  </span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {showManagerPicker && (
                  <div
                    className={`absolute left-0 top-full mt-2 w-60 border rounded-2xl shadow-2xl p-1.5 z-50 backdrop-blur-xl ${
                      isLight
                        ? 'bg-white border-neutral-200 text-neutral-900'
                        : 'bg-[#111116] border-white/[0.1] text-white'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider px-2 py-1">
                      {t('group.managerLabel')}
                    </div>
                    <div className="space-y-0.5 max-h-56 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateGroupManager(conversation.id, undefined);
                          setShowManagerPicker(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-between ${
                          !conversation.managerBotId
                            ? 'bg-blue-600 text-white font-semibold'
                            : isLight
                            ? 'hover:bg-neutral-100 text-neutral-700'
                            : 'hover:bg-white/[0.06] text-neutral-300'
                        }`}
                      >
                        <span>{t('group.managerAuto')}</span>
                        {!conversation.managerBotId && <Check className="w-3.5 h-3.5" />}
                      </button>

                      {(groupBots.length > 0 ? groupBots : bots).map((b) => {
                        const isSelected = conversation.managerBotId === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              onUpdateGroupManager(conversation.id, b.id);
                              setShowManagerPicker(false);
                            }}
                            className={`w-full text-left p-2 rounded-xl flex items-center gap-2 transition-all text-xs cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold'
                                : isLight
                                ? 'hover:bg-neutral-100 text-neutral-700'
                                : 'hover:bg-white/[0.06] text-neutral-300'
                            }`}
                          >
                            <AvatarRenderer
                              shape={b.avatarShape}
                              color={b.avatarColor}
                              expression={b.avatarExpression}
                              size="xs"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{b.name}</div>
                              <div className="text-[10px] opacity-70 truncate">{b.role}</div>
                            </div>
                            {isSelected && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ORTA: BOT BİLGİ HAPI & HIZLI GEÇİŞ */}
          <div className="relative" ref={botPickerRef}>
            <div
              onClick={() => setShowBotPicker(!showBotPicker)}
              title={t('chat.switchOrEditBot')}
              className={`group flex items-center gap-2.5 px-3.5 py-1 rounded-full border cursor-pointer transition-all shadow-sm ${
                isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200/80 border-neutral-200 text-neutral-900'
                  : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] hover:border-white/20 text-white'
              }`}
            >
              {activeBot && (
                <AvatarRenderer
                  shape={activeBot.avatarShape}
                  color={activeBot.avatarColor}
                  expression={activeBot.avatarExpression}
                  size="xs"
                />
              )}
              <span className="text-xs font-semibold tracking-tight">
                {conversation?.isGroup ? conversation.title : activeBot?.name || t('chat.chatDefaultTitle')}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-400 group-hover:text-white transition-colors" />
            </div>

            {/* Hızlı Bot Değiştirme Açılır Menüsü */}
            {showBotPicker && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 border rounded-2xl shadow-2xl p-1.5 z-50 backdrop-blur-xl ${
                  isLight
                    ? 'bg-white border-neutral-200 text-neutral-900'
                    : 'bg-[#111116] border-white/[0.1] text-white'
                }`}
              >
                <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider px-2 py-1 flex items-center justify-between">
                  <span>{t('chat.bots')}</span>
                  {activeBot && onEditBot && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowBotPicker(false);
                        onEditBot(activeBot);
                      }}
                      className="text-blue-500 hover:underline capitalize font-normal cursor-pointer"
                    >
                      {t('chat.edit')}
                    </button>
                  )}
                </div>
                <div className="space-y-0.5 max-h-56 overflow-y-auto">
                  {bots.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setShowBotPicker(false);
                        const dm = b.id ? `dm-${b.id}` : '';
                        if (onSelectConversation) onSelectConversation(dm);
                      }}
                      className={`w-full text-left p-2 rounded-xl flex items-center gap-2.5 transition-all text-xs cursor-pointer ${
                        activeBot?.id === b.id
                          ? 'bg-blue-600 text-white font-semibold'
                          : 'hover:bg-white/[0.06] text-neutral-300'
                      }`}
                    >
                      <AvatarRenderer
                        shape={b.avatarShape}
                        color={b.avatarColor}
                        expression={b.avatarExpression}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{b.name}</div>
                        <div className="text-[10px] opacity-70 truncate">{b.role}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SAĞ: SİSTEM MONİTÖRÜ & DIŞA AKTAR & GÖMÜLÜ TARAYICI */}
          <div className="flex items-center gap-1.5">
            {/* PROJE KLASÖRÜ SEÇİCİ (Tekli ve Grup Sohbetleri) */}
            {conversation && (
              <button
                type="button"
                onClick={async () => {
                  const bridge = (window as any).bulutbotAPI;
                  if (bridge?.selectDirectory) {
                    const res = await bridge.selectDirectory();
                    if (res?.success && res.path && onUpdateWorkspacePath) {
                      onUpdateWorkspacePath(conversation.id, res.path);
                    }
                  }
                }}
                title={conversation.workspacePath || 'Proje klasörü seç'}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] transition-all cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700'
                    : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-300 hover:text-white'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span className="max-w-[140px] truncate font-medium">
                  {conversation.workspacePath ? conversation.workspacePath.split(/[/\\]/).pop() : 'Proje Klasörü'}
                </span>
              </button>
            )}

            {/* SOHBET İÇİ ARAMA */}
            {isChatSearchOpen ? (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl border bg-white/[0.04] border-white/[0.1] text-xs">
                <Search className="w-3.5 h-3.5 text-neutral-400" />
                <input
                  type="text"
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder={t('chat.chatSearch')}
                  className="bg-transparent outline-none text-xs w-32 md:w-44 text-white placeholder-neutral-500 font-normal"
                  autoFocus
                />
                {chatSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setChatSearchQuery('')}
                    className="text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsChatSearchOpen(false);
                    setChatSearchQuery('');
                  }}
                  className="text-neutral-500 hover:text-neutral-300 ml-1 text-[10px] cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ) : (
              messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsChatSearchOpen(true)}
                  title={t('chat.chatSearch')}
                  className={`p-2 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700'
                      : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              )
            )}

            {/* SOHBETİ TEMİZLE */}
            {messages.length > 0 && onClearMessages && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t('chat.clearChatConfirm') || 'Sohbet temizlensin mi?')) {
                    onClearMessages(conversation?.id);
                    showToast(t('chat.chatCleared') || 'Sohbet temizlendi.');
                  }
                }}
                title={t('chat.clearChat')}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  isLight
                    ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700 hover:text-red-600'
                    : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-400 hover:text-red-400'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportChat}
                title={t('chat.exportMarkdown')}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  isLight
                    ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700'
                    : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-400 hover:text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowBrowser(!showBrowser)}
              title={t('chat.openBrowser')}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                showBrowser
                  ? 'bg-blue-600/30 border-blue-500/60 text-blue-300'
                  : isLight
                  ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700'
                  : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* SOHBET AKIŞI */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Karakter Tanıtımı (Sohbet başlangıcı) */}
          {messages.length <= 1 && (
            <div className="max-w-md mx-auto my-auto text-center flex flex-col items-center justify-center py-8 select-none">
              <AvatarRenderer
                shape={activeBot?.avatarShape || 'circle'}
                color={activeBot?.avatarColor || 'blue'}
                expression={activeBot?.avatarExpression || 'neutral'}
                size="2xl"
                animate={true}
              />
              <h2
                className={`text-base font-bold mt-4 tracking-tight ${
                  isLight ? 'text-neutral-900' : 'text-white'
                }`}
              >
                {activeBot?.name}
              </h2>
              <p className="text-xs text-neutral-400 mt-1 max-w-sm leading-relaxed">
                {activeBot?.role || t('chat.botWaiting')}
              </p>

              {/* Hızlı Eylem Kartları */}
              <div className="grid grid-cols-2 gap-2 mt-6 w-full max-w-md">
                {quickPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={p.action}
                    className={`p-2.5 rounded-xl border text-[11px] text-left transition-all cursor-pointer active:scale-95 ${
                      isLight
                        ? 'bg-neutral-100/70 hover:bg-neutral-200/80 border-neutral-200 text-neutral-700 hover:text-neutral-900'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] text-neutral-300 hover:text-white'
                    }`}
                  >
                    {p.text}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mesaj Listesi */}
          {(() => {
            const displayedMessages = chatSearchQuery.trim()
              ? messages.filter((m) =>
                  m.content.toLowerCase().includes(chatSearchQuery.toLowerCase()) ||
                  m.senderName.toLowerCase().includes(chatSearchQuery.toLowerCase())
                )
              : messages;

            if (chatSearchQuery.trim() && displayedMessages.length === 0) {
              return (
                <div className="text-center py-12 text-xs text-neutral-400">
                  {t('chat.noMatchingMessages', { query: chatSearchQuery })}
                </div>
              );
            }

            return displayedMessages.map((msg) => {
              const isUser = msg.senderId === 'user';
              let cleanContent = !isUser ? msg.content.replace(/^\[[^\]]+\]:\s*/, '') : msg.content;
              if (!isUser) {
                cleanContent = cleanContent.replace(/\[TOOL:RUN\]\s*.*?(?=\n|$)/g, '').trim();
              }
              const blocks = parseMarkdownBlocks(cleanContent);

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-2xl ${
                  isUser ? 'ml-auto' : 'mr-auto'
                }`}
              >
                {/* Bot Kimliği */}
                {!isUser && (
                  <div className="flex items-center gap-2 mb-1.5 px-1">
                    <AvatarRenderer
                      shape={msg.senderAvatar.shape}
                      color={msg.senderAvatar.color}
                      expression={msg.senderAvatar.expression}
                      size="xs"
                      animate={false}
                    />
                    <span
                      className={`text-xs font-semibold ${
                        isLight ? 'text-neutral-800' : 'text-neutral-300'
                      }`}
                    >
                      {msg.senderName}
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                )}

                {/* Mesaj Kapsülü */}
                <div
                  className={`p-4 rounded-2xl text-xs leading-relaxed select-text shadow-sm relative ${
                    isUser
                      ? isLight
                        ? 'bg-blue-600 text-white rounded-tr-sm shadow-md'
                        : 'bg-neutral-800 text-neutral-100 border border-white/[0.08] rounded-tr-sm shadow-md'
                      : isLight
                      ? 'bg-neutral-100 border border-neutral-200 text-neutral-900 rounded-tl-sm'
                      : 'bg-[#101015] border border-white/[0.08] text-neutral-200 rounded-tl-sm'
                  }`}
                >
                  {/* Ekli Görseller */}
                  {msg.attachedImages && msg.attachedImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {msg.attachedImages.map((img) => (
                        <img
                          key={img.id}
                          src={img.url}
                          alt={img.name || 'Görsel'}
                          className="max-w-[220px] max-h-[160px] object-cover rounded-xl border border-white/10 shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => window.open(img.url, '_blank')}
                        />
                      ))}
                    </div>
                  )}

                  {isUser ? (
                    blocks.map((b, bIdx) =>
                      b.type === 'code' ? (
                        <CodeBlockRenderer key={bIdx} code={b.content} language={b.language} />
                      ) : (
                        <TextRenderer key={bIdx} text={b.content} />
                      )
                    )
                  ) : (
                    <AnimatedBotMessage
                      content={cleanContent}
                      timestamp={msg.timestamp}
                      isStreaming={msg.isStreaming}
                      renderContent={(partial) =>
                        parseMarkdownBlocks(partial).map((b, bIdx) =>
                          b.type === 'code' ? (
                            <CodeBlockRenderer key={bIdx} code={b.content} language={b.language} />
                          ) : (
                            <TextRenderer key={bIdx} text={b.content} />
                          )
                        )
                      }
                    />
                  )}

                  {/* Kopyalama ve Sesli Okuma Düğmeleri (Hover ile görünür) */}
                  <div className="absolute right-2 bottom-1.5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                    {SpeechService.isTtsSupported() && (
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak(msg.id, cleanContent)}
                        className="p-1 rounded hover:bg-black/20 dark:hover:bg-white/10 text-neutral-400 hover:text-white text-[10px] flex items-center gap-1 cursor-pointer"
                        title={speakingMsgId === msg.id ? t('chat.stopSpeaking') : t('chat.speakMessage')}
                      >
                        {speakingMsgId === msg.id ? (
                          <VolumeX className="w-3 h-3 text-blue-400" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg.id, cleanContent)}
                      className="p-1 rounded hover:bg-black/20 dark:hover:bg-white/10 text-neutral-400 hover:text-white text-[10px] flex items-center gap-1 cursor-pointer"
                      title={t('chat.copyMessage')}
                    >
                      {copiedMsgId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Gelişmiş Araç & Terminal Yürütme Kartları */}
                <ToolCallList
                  messageId={msg.id}
                  toolCalls={msg.toolCalls}
                  isLight={isLight}
                  onResolveTool={onResolveTool}
                  onNotify={showToast}
                />
              </div>
            );
          });
        })()}

          {/* Yanıt Yükleniyor Göstergesi */}
          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              <span>
                {activeRespondingBotName
                  ? t('chat.botThinking', { name: activeRespondingBotName })
                  : t('chat.preparingReply')}
              </span>
              {onStopGeneration && (
                <button
                  type="button"
                  onClick={onStopGeneration}
                  className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 transition-colors cursor-pointer"
                  title={t('chat.stopGeneration')}
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>{t('chat.stopGeneration')}</span>
                </button>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ALT @MENTION OTOTAMAMLAYICI */}
        {showMentions && (
          <div
            className={`absolute bottom-20 left-12 z-40 w-64 border rounded-2xl shadow-2xl p-1.5 ${
              isLight
                ? 'bg-white border-neutral-200'
                : 'bg-[#111116] border-white/[0.1]'
            }`}
          >
            <div className="text-[10px] uppercase font-bold text-neutral-500 px-2 py-1">
              {t('chat.mentionBot')}
            </div>
            {bots.map((b) => (
              <button
                key={b.id}
                onClick={() => insertMention(b.name)}
                className="w-full text-left p-2 hover:bg-blue-500/10 rounded-xl flex items-center gap-2.5 text-xs cursor-pointer"
              >
                <AvatarRenderer
                  shape={b.avatarShape}
                  color={b.avatarColor}
                  expression={b.avatarExpression}
                  size="xs"
                />
                <div>
                  <span className="font-semibold block">{b.name}</span>
                  <span className="text-[10px] text-neutral-400">{b.role}</span>
                </div>
              </button>
            ))}
            <div className="text-[10px] uppercase font-bold text-neutral-500 px-2 pt-2 pb-1 border-t border-white/[0.06] mt-1">
              Antigravity Pluginleri
            </div>
            {[
              { tag: 'gmail', desc: 'Gmail e-postalarına bak / gönder' },
              { tag: 'calendar', desc: 'Google Takvim etkinlikleri' },
              { tag: 'drive', desc: 'Google Drive dosyaları' },
              { tag: 'docs', desc: 'Google Docs belgeleri' },
              { tag: 'sheets', desc: 'Google Sheets tabloları' },
              { tag: 'slides', desc: 'Google Slides sunumları' }
            ].map((p) => (
              <button
                key={p.tag}
                onClick={() => insertMention(p.tag)}
                className="w-full text-left px-2 py-1.5 hover:bg-purple-500/10 rounded-xl flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="font-semibold text-purple-400">@{p.tag}</span>
                <span className="text-[10px] text-neutral-400 truncate ml-2">{p.desc}</span>
              </button>
            ))}
          </div>
        )}

        {/* GİRİŞ ALANI (INPUT BAR) */}
        <div className="p-4 pt-1 border-t border-white/[0.04] shrink-0">
          <div
            className={`rounded-2xl border transition-all ${
              isLight
                ? 'bg-neutral-50/90 border-neutral-200/90 shadow-sm focus-within:border-blue-500'
                : 'bg-[#121217] border-white/[0.08] shadow-xl focus-within:border-blue-500/60'
            }`}
          >
            {/* Görsel ve Doküman Önizleme Şeridi */}
            {(attachedImages.length > 0 || attachedDocs.length > 0) && (
              <div className="flex items-center gap-2 px-4 pt-3 pb-1 overflow-x-auto border-b border-white/[0.04]">
                {attachedImages.map((img) => (
                  <div key={img.id} className="relative group/thumb shrink-0">
                    <img
                      src={img.url}
                      alt={img.name || 'Görsel'}
                      className="w-14 h-14 object-cover rounded-xl border border-white/10 shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      title={t('chat.removeImage')}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-[9px] shadow-md cursor-pointer transition-transform hover:scale-110"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {attachedDocs.map((doc) => (
                  <div key={doc.id} className="relative group/doc shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs">
                    <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                    <div className="max-w-[120px] truncate">
                      <span className="font-semibold block truncate text-neutral-200">{doc.name}</span>
                      <span className="text-[9px] text-neutral-400">{(doc.size / 1024).toFixed(1)} KB</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDoc(doc.id)}
                      className="w-4 h-4 bg-red-500/80 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-[9px] cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Kısayol (Slash Command) Öneri Çubuğu */}
            {input.startsWith('/') && !input.includes(' ') && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-white/[0.06] overflow-x-auto bg-blue-500/5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 shrink-0">
                  {t('common.actions')}:
                </span>
                {slashCommands
                  .filter((s) => s.cmd.toLowerCase().startsWith(input.toLowerCase()))
                  .map((s) => (
                    <button
                      key={s.cmd}
                      type="button"
                      onClick={s.action}
                      className="px-2 py-0.5 rounded-lg text-xs bg-white/[0.06] hover:bg-blue-600 hover:text-white transition-all text-neutral-300 font-mono flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                    >
                      <span className="font-bold text-blue-400 hover:text-white">{s.cmd}</span>
                      <span className="text-[10px] opacity-70 font-sans">{s.desc}</span>
                    </button>
                  ))}
              </div>
            )}

            {/* Metin Alanı */}
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={t('chat.inputPlaceholder', { name: activeBot?.name || t('chat.inputDefaultBot') })}
              className={`w-full px-4 pt-3 pb-2 text-xs bg-transparent outline-none resize-none max-h-44 ${
                isLight ? 'text-neutral-900 placeholder-neutral-400' : 'text-neutral-100 placeholder-neutral-500'
              }`}
            />

            {/* Alt Çubuk: Model Seçimi, Yetki & Gönder */}
            <div className="px-3 pb-2.5 pt-1 flex items-center justify-between">
              {/* Sol: Ekle (+) ve Model Seçimi */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenNewBotModal}
                  className="p-1.5 text-neutral-400 hover:text-blue-500 rounded-lg hover:bg-neutral-200/50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  title={t('sidebar.newBot')}
                >
                  <Plus className="w-4 h-4" />
                </button>

                {/* Model Seçici */}
                <div className="relative" ref={modelPickerRef}>
                  <button
                    type="button"
                    onClick={() => setShowModelPicker(!showModelPicker)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      isLight
                        ? 'text-neutral-700 hover:bg-neutral-200/70'
                        : 'text-neutral-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {conversation?.isGroup && groupBots.length > 1 && pickerTargetBot && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 font-semibold max-w-[100px] truncate">
                        <Users className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{pickerTargetBot.name}</span>
                      </span>
                    )}
                    <span>{formatModelName(pickerTargetBot?.modelId || 'gemini-3.8-flash')}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold uppercase">
                      {pickerTargetBot?.effort || 'medium'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                  </button>

                  {/* Model Seçim Menüsü */}
                  {showModelPicker && (
                    <div
                      className={`absolute left-0 bottom-full mb-2 ${
                        conversation?.isGroup && groupBots.length > 1 ? 'w-80' : 'w-72'
                      } border rounded-2xl shadow-2xl p-2 z-50 backdrop-blur-xl ${
                        isLight
                          ? 'bg-white border-neutral-200 text-neutral-800'
                          : 'bg-[#101015] border-white/[0.1] text-neutral-100'
                      }`}
                    >
                      {/* Grup İçi Bot Seçici (Her Botun Model & Eforunu Ayrı Yönet) */}
                      {conversation?.isGroup && groupBots.length > 1 && (
                        <div className="px-1.5 pb-2 mb-1.5 border-b border-white/[0.06]">
                          <div className="text-[10px] uppercase font-bold text-neutral-400 mb-1.5 flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3 text-purple-400" />
                              {t('chat.groupBots')} ({groupBots.length})
                            </span>
                            {pickerTargetBot && (
                              <span className="text-purple-400 truncate max-w-[130px] normal-case">
                                {pickerTargetBot.name}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                            {groupBots.map((gb) => {
                              const isTarget = pickerTargetBot?.id === gb.id;
                              return (
                                <button
                                  key={gb.id}
                                  type="button"
                                  onClick={() => setSelectedPickerBotId(gb.id)}
                                  className={`w-full text-left px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 text-[11px] transition-all cursor-pointer ${
                                    isTarget
                                      ? 'bg-purple-600/25 border border-purple-500/40 text-white font-semibold'
                                      : isLight
                                      ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                                      : 'bg-white/[0.03] hover:bg-white/[0.07] text-neutral-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <AvatarRenderer
                                      shape={gb.avatarShape}
                                      color={gb.avatarColor}
                                      expression={gb.avatarExpression}
                                      size="xs"
                                    />
                                    <span className="truncate">{gb.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-[10px] opacity-75 truncate max-w-[90px] font-mono">
                                      {formatModelName(gb.modelId)}
                                    </span>
                                    <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-400 uppercase font-bold">
                                      {gb.effort || 'medium'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/[0.06] mb-1.5">
                        <span className="text-[10px] uppercase font-bold text-neutral-400">
                          {t('chat.models', { count: displayModels.length })}
                        </span>
                        <button
                          onClick={() => {
                            fetchLiveModels();
                            ApiService.fetchAgyUsage()
                              .then((groups) => {
                                if (groups.length > 0) {
                                  UsageService.setAgyLiveQuota(groups);
                                  setAgyQuotaGroups(groups);
                                }
                              })
                              .catch(() => {});
                          }}
                          disabled={isFetchingModels}
                          className="text-[10px] text-blue-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-2.5 h-2.5 ${isFetchingModels ? 'animate-spin' : ''}`} />
                          <span>{t('chat.refreshModels')}</span>
                        </button>
                      </div>

                      {/* Gerçek Agy Kota / Limit Göstergesi (agy /usage) */}
                      {(() => {
                        const budget = UsageService.getAgyBudgetStatus();
                        return (
                          <div className="px-1.5 pb-2 mb-1.5 border-b border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] uppercase font-bold text-neutral-400">
                                Agy Limit (Canlı)
                              </span>
                              {budget.economyLevel !== 'normal' ? (
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                  budget.economyLevel === 'critical'
                                    ? 'bg-red-500/20 text-red-400'
                                    : 'bg-amber-500/20 text-amber-400'
                                }`}>
                                  {budget.economyLevel === 'critical' ? 'Kritik Tasarruf' : 'Tasarruf Modu'}
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-emerald-400">
                                  %{budget.remainingPercent}
                                </span>
                              )}
                            </div>

                            {agyQuotaGroups.length > 0 ? (
                              <div className="space-y-1">
                                {agyQuotaGroups.map((g) => {
                                  const fiveH = g.buckets.find((b) => b.window === '5h');
                                  const weekly = g.buckets.find((b) => b.window === 'weekly');
                                  const p5 = fiveH ? Math.round(fiveH.remaining_fraction * 100) : null;
                                  const pw = weekly ? Math.round(weekly.remaining_fraction * 100) : null;
                                  const minP = Math.min(p5 ?? 100, pw ?? 100);
                                  return (
                                    <div key={g.name} className="text-[10px]">
                                      <div className="flex items-center justify-between text-neutral-300">
                                        <span className="truncate font-medium">{g.name.replace(' Models', '').replace(' models', '')}</span>
                                        <span className={`font-semibold ${minP <= 15 ? 'text-red-400' : minP <= 40 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                          {p5 !== null ? `5s:%${p5}` : ''}{p5 !== null && pw !== null ? ' · ' : ''}{pw !== null ? `H:%${pw}` : ''}
                                        </span>
                                      </div>
                                      <div className={`w-full h-1 rounded-full overflow-hidden mt-0.5 ${isLight ? 'bg-neutral-200' : 'bg-white/10'}`}>
                                        <div
                                          className={`h-full rounded-full ${minP <= 15 ? 'bg-red-500' : minP <= 40 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                          style={{ width: `${minP}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="text-[10px] text-neutral-500">
                                Kullanılan: {Math.round(budget.usedTokens / 1000)}K / {Math.round(budget.dailyLimit / 1000)}K token
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Modele Göre Dinamik Efor / Thinking Seçici */}
                      {(() => {
                        const effortOpts = ApiService.getEffortOptionsForModel(
                          pickerTargetBot?.modelId || '',
                          pickerTargetBot?.backend
                        );
                        const gridCols = effortOpts.length === 2 ? 'grid-cols-2' : 'grid-cols-5';
                        return (
                          <div className="px-1.5 pb-2 mb-1.5 border-b border-white/[0.06]">
                            <div className="text-[10px] uppercase font-bold text-neutral-400 mb-1">
                              Efor / Düşünme Modu
                            </div>
                            <div className={`grid ${gridCols} gap-1`}>
                              {effortOpts.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    if (pickerTargetBot && onUpdateBotEffort) {
                                      onUpdateBotEffort(pickerTargetBot.id, opt.id);
                                    }
                                  }}
                                  className={`py-1 rounded-md text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                                    (pickerTargetBot?.effort || effortOpts[0].id) === opt.id
                                      ? 'bg-emerald-600 text-white'
                                      : isLight
                                      ? 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                                      : 'bg-white/[0.05] text-neutral-400 hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      <div className="relative mb-1.5">
                        <Search className="w-3 h-3 text-neutral-500 absolute left-2.5 top-2" />
                        <input
                          type="text"
                          value={modelSearch}
                          onChange={(e) => setModelSearch(e.target.value)}
                          placeholder={t('chat.filterModels')}
                          className={`w-full rounded-lg pl-7 pr-2.5 py-1 text-xs outline-none font-mono ${
                            isLight
                              ? 'bg-neutral-100 border border-neutral-200 text-neutral-900'
                              : 'bg-[#16161d] border border-white/[0.08] text-white'
                          }`}
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto space-y-0.5">
                        {displayModels.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => handleModelSelect(m.id)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-all flex flex-col cursor-pointer ${
                              pickerTargetBot?.modelId === m.id
                                ? 'bg-blue-600 text-white font-semibold'
                                : 'hover:bg-neutral-100 dark:hover:bg-white/[0.05] text-neutral-400'
                            }`}
                          >
                            <span className="truncate">{m.label}</span>
                            {m.desc && <span className="text-[10px] opacity-70 truncate">{m.desc}</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Sağ: Yetki Seçici, Mikrofon ve Gönder Butonu */}
              <div className="flex items-center gap-2 relative">
                {/* Yetki Seçici */}
                <div className="relative" ref={accessPickerRef}>
                  <button
                    type="button"
                    onClick={() => setShowAccessPicker(!showAccessPicker)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      isLight
                        ? 'text-neutral-700 hover:bg-neutral-200/70'
                        : 'text-neutral-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                    title={t('chat.computerAccess')}
                  >
                    {systemAccessMode === 'full_access' ? (
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 text-blue-500" />
                    )}
                    <span>{systemAccessMode === 'full_access' ? t('chat.fullAccessMode') : t('chat.permissionMode')}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                  </button>

                  {/* Yetki Menüsü */}
                  {showAccessPicker && (
                    <div
                      className={`absolute right-0 bottom-full mb-2 w-52 border rounded-xl shadow-2xl p-1 z-50 backdrop-blur-xl space-y-0.5 ${
                        isLight
                          ? 'bg-white border-neutral-200 text-neutral-900'
                          : 'bg-[#101015] border-white/[0.1] text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateSystemAccessMode) onUpdateSystemAccessMode('permission_required');
                          setShowAccessPicker(false);
                        }}
                        className={`w-full text-left p-2 rounded-lg text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          systemAccessMode === 'permission_required'
                            ? 'bg-blue-500/10 text-blue-500 font-semibold'
                            : 'hover:bg-neutral-100 dark:hover:bg-white/[0.05] text-neutral-400'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5 text-blue-500" />
                        <div>
                          <div>{t('chat.permissionModeDesc')}</div>
                          <div className="text-[10px] text-neutral-400 font-normal">{t('chat.confirmBeforeExec')}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateSystemAccessMode) onUpdateSystemAccessMode('full_access');
                          setShowAccessPicker(false);
                        }}
                        className={`w-full text-left p-2 rounded-lg text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          systemAccessMode === 'full_access'
                            ? 'bg-amber-500/10 text-amber-500 font-semibold'
                            : 'hover:bg-neutral-100 dark:hover:bg-white/[0.05] text-neutral-400'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        <div>
                          <div>{t('chat.fullAccessMode')}</div>
                          <div className="text-[10px] text-neutral-400 font-normal">{t('chat.fullAccessDesc')}</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Görsel Yükleme Butonu */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleImageFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t('chat.imageUpload')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    attachedImages.length > 0
                      ? 'text-blue-400 bg-blue-500/15'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>

                {/* Doküman / Kod Yükleme Butonu */}
                <input
                  type="file"
                  ref={docInputRef}
                  accept=".txt,.md,.json,.js,.ts,.tsx,.py,.csv,.html,.css,.log,.sh,.yml,.yaml,.xml,.sql"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleDocFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  title="Belge / Kod Dosyası Ekle"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    attachedDocs.length > 0
                      ? 'text-blue-400 bg-blue-500/15'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </button>

                {/* Mikrofon (Sesli Dikte) */}
                <button
                  type="button"
                  onClick={toggleSpeechRecognition}
                  title={isListening ? t('chat.voiceStop') : t('chat.voiceCommand')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    isListening
                      ? 'bg-red-500/20 text-red-400 animate-pulse border border-red-500/40 shadow-sm shadow-red-500/30'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                </button>

                {/* Durdur / Gönder Butonu */}
                {isLoading && onStopGeneration ? (
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    title={t('chat.stopGeneration')}
                    aria-label={t('chat.stopGeneration')}
                    className="w-8 h-8 rounded-xl bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all shadow-md shadow-red-600/30 cursor-pointer active:scale-95"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={(!input.trim() && attachedImages.length === 0 && attachedDocs.length === 0) || isLoading}
                    className="w-8 h-8 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all shadow-md shadow-blue-600/30 cursor-pointer active:scale-95"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        {/* GERİ BİLDİRİM BİLDİRİMİ (TOAST) */}
        {toastMessage && (
          <div className="absolute bottom-20 right-8 z-50 px-4 py-2 rounded-xl bg-neutral-900 border border-white/20 text-white text-xs shadow-2xl flex items-center gap-2 backdrop-blur-md">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </main>

      {/* GÖMÜLÜ TARAYICI YAN PANELİ */}
      <EmbeddedBrowser
        isOpen={showBrowser}
        onClose={() => setShowBrowser(false)}
        initialQuery={browserQuery}
      />
    </div>
  );
};
