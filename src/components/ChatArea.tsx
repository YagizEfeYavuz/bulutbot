import React, { useState, useRef, useEffect } from 'react';
import { Conversation, Message, Bot, ToolCall, SystemAccessMode, ThemeMode, AttachedImage } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { EmbeddedBrowser } from './EmbeddedBrowser';
import { SystemService } from '../services/systemService';
import { ApiService } from '../services/apiService';
import { OrchestratorService } from '../services/orchestratorService';
import { safeJsonParse } from '../store/useFareStore';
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
  RotateCcw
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
  onClearMessages?: (conversationId?: string) => void;
  onResolveTool: (messageId: string, toolId: string, approved: boolean) => void;
  onOpenNewBotModal: () => void;
  onEditBot?: (bot: Bot) => void;
  onUpdateBotModel?: (botId: string, modelId: string) => void;
  onOpenMailbox?: () => void;
  onSelectConversation?: (id: string) => void;
}

interface ContentBlock {
  type: 'code' | 'text';
  language?: string;
  content: string;
}

function parseMarkdownBlocks(raw: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({
        type: 'text',
        content: raw.slice(lastIndex, match.index)
      });
    }
    blocks.push({
      type: 'code',
      language: match[1]?.trim() || 'kod',
      content: match[2]?.replace(/\n$/, '') || ''
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < raw.length) {
    blocks.push({
      type: 'text',
      content: raw.slice(lastIndex)
    });
  }

  return blocks.length > 0 ? blocks : [{ type: 'text', content: raw }];
}

const CodeBlockRenderer: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/[0.08] bg-[#090a0e] text-neutral-200 shadow-md">
      <div className="flex items-center justify-between px-3 py-1.5 bg-black/40 border-b border-white/[0.06] text-[10px] font-mono text-neutral-400">
        <span className="uppercase font-semibold tracking-wider text-blue-400">{language || t('chat.code')}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white/10 transition-colors text-neutral-300 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? t('chat.copiedCode') : t('chat.copyCode')}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed select-text text-neutral-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const TextRenderer: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 select-text">
      {lines.map((line, idx) => {
        // Liste elemanı kontrolü
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-blue-500 font-bold mt-0.5">•</span>
              <span>{renderInlineText(line.slice(2))}</span>
            </div>
          );
        }
        // Boş satır
        if (!line.trim()) {
          return <div key={idx} className="h-1.5" />;
        }
        // Başlık
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-bold text-sm text-blue-400 mt-2 mb-1">
              {renderInlineText(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ') || line.startsWith('# ')) {
          return (
            <h3 key={idx} className="font-bold text-base text-white mt-2 mb-1">
              {renderInlineText(line.replace(/^#+\s/, ''))}
            </h3>
          );
        }

        return <p key={idx}>{renderInlineText(line)}</p>;
      })}
    </div>
  );
};

function renderInlineText(line: string) {
  // Basit inline kod ve kalın metin ayrıştırma
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);

  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1.5 py-0.5 rounded bg-black/30 text-blue-300 font-mono text-[11px] border border-white/[0.06]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-bold text-white">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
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
  onClearMessages,
  onResolveTool,
  onOpenNewBotModal,
  onEditBot,
  onUpdateBotModel,
  onOpenMailbox,
  onSelectConversation
}) => {
  const { t, language } = useTranslation();
  const [input, setInput] = useState('');
  const [isChatSearchOpen, setIsChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [showMentions, setShowMentions] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showAccessPicker, setShowAccessPicker] = useState(false);
  const [showBotPicker, setShowBotPicker] = useState(false);
  const [showBrowser, setShowBrowser] = useState(false);
  const [browserQuery, setBrowserQuery] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [liveModels, setLiveModels] = useState<{ id: string; label: string; desc?: string }[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [showSysInfo, setShowSysInfo] = useState(false);
  const [sysData, setSysData] = useState<any>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [attachedDocs, setAttachedDocs] = useState<{ id: string; name: string; content: string; size: number }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const handleDocFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        showToast(`${file.name} çok büyük (maksimum 2 MB).`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (typeof text === 'string') {
          setAttachedDocs((prev) => [
            ...prev,
            {
              id: 'doc-' + Date.now() + '-' + Math.random().toString(36).substring(7),
              name: file.name,
              content: text,
              size: file.size
            }
          ]);
        }
      };
      reader.readAsText(file);
    });
  };

  const removeDoc = (id: string) => {
    setAttachedDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const handleImageFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          const base64Data = result.split(',')[1];
          setAttachedImages((prev) => [
            ...prev,
            {
              id: 'img-' + Date.now() + '-' + Math.random().toString(36).substring(7),
              url: result,
              mimeType: file.type,
              base64Data,
              name: file.name
            }
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (id: string) => {
    setAttachedImages((prev) => prev.filter((img) => img.id !== id));
  };

  const toggleSpeechRecognition = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(t('chat.voiceNotSupported') || 'Ses tanıma desteklenmiyor.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === 'tr' ? 'tr-TR' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        showToast(t('chat.voiceListening') || 'Dinleniyor... Konuşun');
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInput((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        if (event.error !== 'no-speech') {
          showToast(t('chat.voiceError') || 'Ses tanıma hatası.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Speech recognition start error:', err);
      setIsListening(false);
      showToast(t('chat.voiceNotSupported') || 'Mikrofon başlatılamadı.');
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2500);
  };

  const fetchSysInfo = async () => {
    try {
      if (typeof window !== 'undefined' && window.farebotAPI?.getSystemInfo) {
        const info = await window.farebotAPI.getSystemInfo();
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

  const toggleToolExpand = (toolId: string) => {
    setExpandedTools((prev) => ({ ...prev, [toolId]: !prev[toolId] }));
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelPickerRef = useRef<HTMLDivElement>(null);
  const accessPickerRef = useRef<HTMLDivElement>(null);
  const botPickerRef = useRef<HTMLDivElement>(null);

  const isLight = themeMode === 'light';
  const activeBot = bots.find((b) => conversation?.participantBotIds.includes(b.id)) || bots[0];

  // Canlı Model Listesi Çekme
  const fetchLiveModels = async () => {
    setIsFetchingModels(true);
    try {
      const keys = safeJsonParse<any[]>(localStorage.getItem('farebot_api_keys'), []);
      const geminiKey = keys.find((k: any) => k.provider === 'gemini');
      const openaiKey = keys.find((k: any) => k.provider === 'openai');

      let list: { id: string; label: string; desc?: string }[] = [];

      if (geminiKey?.key) {
        const gModels = await ApiService.fetchGeminiModels(geminiKey.key);
        list = list.concat(gModels.map((m) => ({ id: m.id, label: m.id, desc: m.name })));
      }

      if (openaiKey?.key) {
        const oModels = await ApiService.fetchOpenAIModels(openaiKey.key, openaiKey.endpoint);
        list = list.concat(oModels.map((m) => ({ id: m.id, label: m.id, desc: m.description })));
      }

      const ollamaKey = keys.find((k: any) => k.provider === 'ollama');
      if (ollamaKey) {
        try {
          const olModels = await ApiService.fetchOllamaModels(ollamaKey.endpoint);
          list = list.concat(olModels.map((m) => ({ id: m.id, label: m.id, desc: m.description || 'Ollama Yerel' })));
        } catch {}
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
    if (showModelPicker && liveModels.length === 0) {
      fetchLiveModels();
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
    };
    if (showModelPicker || showAccessPicker || showBotPicker) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showModelPicker, showAccessPicker, showBotPicker]);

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
    if (activeBot && onUpdateBotModel) {
      onUpdateBotModel(activeBot.id, mId);
    }
    setShowModelPicker(false);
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
        const plan = OrchestratorService.decomposeTask(currentGoal, targetBots.length > 0 ? targetBots : bots);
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
          {/* SOL: SOHBET TİPİ VEYA DURUM */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-neutral-400">
              {conversation?.isGroup ? t('chat.groupRoom') : t('chat.directChannel')}
            </span>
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
            {/* SİSTEM & DONANIM DURUMU (FareBot Özel) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  fetchSysInfo();
                  setShowSysInfo(!showSysInfo);
                }}
                title={t('chat.sysInfoTitle')}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  showSysInfo
                    ? 'bg-blue-600/30 border-blue-500/60 text-blue-300'
                    : isLight
                    ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700'
                    : 'bg-[#141419] hover:bg-[#1c1c24] border-white/[0.08] text-neutral-400 hover:text-white'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
              </button>

              {showSysInfo && (
                <div
                  className={`absolute right-0 top-full mt-2 w-72 border rounded-2xl shadow-2xl p-4 z-50 backdrop-blur-xl ${
                    isLight
                      ? 'bg-white border-neutral-200 text-neutral-900'
                      : 'bg-[#111116] border-white/[0.1] text-white'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-bold tracking-tight">{t('chat.sysInfoHeading')}</span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">
                      {formatPlatformBadge(sysData)}
                    </span>
                  </div>

                  {sysData ? (
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center text-neutral-400">
                        <span>{t('chat.ram')}</span>
                        <span className="text-neutral-200 font-mono">
                          {Math.round(((sysData.totalMemMb - sysData.freeMemMb) / 1024) * 10) / 10} GB /{' '}
                          {Math.round((sysData.totalMemMb / 1024) * 10) / 10} GB
                        </span>
                      </div>
                      <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-blue-500 h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(((sysData.totalMemMb - sysData.freeMemMb) / sysData.totalMemMb) * 100)
                            )}%`
                          }}
                        />
                      </div>

                      <div className="flex justify-between items-center text-neutral-400 pt-1">
                        <span>{t('chat.core')}</span>
                        <span className="text-neutral-200 font-mono text-[11px] truncate max-w-[140px]">
                          {sysData.release}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-neutral-400">
                        <span>{t('chat.userMachine')}</span>
                        <span className="text-neutral-200 font-mono text-[11px]">
                          {sysData.username}@{sysData.hostname}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-neutral-400">
                        <span>{t('chat.uptime')}</span>
                        <span className="text-neutral-200 font-mono text-[11px]">{sysData.uptimeHours} {t('chat.hours')}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-3 text-xs text-neutral-400 animate-pulse">
                      {t('chat.fetchingSysInfo')}
                    </div>
                  )}
                </div>
              )}
            </div>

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

        {/* GRUP SOHBETİ BOT HAPLARI (GROUP PARTICIPANT BOT PILLS) */}
        {conversation?.isGroup && (
          <div
            className={`flex items-center gap-2 overflow-x-auto py-2 px-6 border-b shrink-0 transition-colors ${
              isLight
                ? 'bg-neutral-50 border-neutral-200/80 text-neutral-700'
                : 'bg-[#0c0c10] border-white/[0.04] text-neutral-300'
            }`}
          >
            <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 shrink-0 mr-1 flex items-center gap-1">
              <Users className="w-3 h-3 text-purple-400" />
              {t('chat.groupBots')}:
            </span>
            {conversation.participantBotIds.map((bId) => {
              const b = bots.find((x) => x.id === bId);
              if (!b) return null;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => insertMention(b.name)}
                  title={`@${b.name} - ${b.role}`}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-all cursor-pointer shrink-0 shadow-xs ${
                    isLight
                      ? 'bg-white hover:bg-neutral-100 border-neutral-200 text-neutral-800 hover:border-neutral-300'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-neutral-200 hover:text-white'
                  }`}
                >
                  <AvatarRenderer
                    shape={b.avatarShape}
                    color={b.avatarColor}
                    expression={b.avatarExpression}
                    size="xs"
                    animate={false}
                  />
                  <span className="font-semibold text-[11px]">{b.name}</span>
                  <span className="text-[10px] text-neutral-400 font-mono">@{b.name}</span>
                </button>
              );
            })}
          </div>
        )}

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

                  {blocks.map((b, bIdx) =>
                    b.type === 'code' ? (
                      <CodeBlockRenderer key={bIdx} code={b.content} language={b.language} />
                    ) : (
                      <TextRenderer key={bIdx} text={b.content} />
                    )
                  )}

                  {/* Kopyalama Düğmesi (Hover ile görünür) */}
                  <div className="absolute right-2 bottom-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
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
                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="mt-2.5 space-y-2 w-full">
                    {msg.toolCalls.map((tool) => {
                      const isExpanded = !!expandedTools[tool.id];
                      const cmdText =
                        tool.name === 'run_command'
                          ? tool.params?.command || 'terminal'
                          : tool.name;
                      const isPending = tool.status === 'pending';
                      const isRunning = tool.status === 'running';
                      const isFailed = tool.status === 'failed' || (tool.exitCode !== undefined && tool.exitCode !== 0);
                      const isCompleted = tool.status === 'completed' && !isFailed;
                      const isRejected = tool.status === 'rejected';

                      return (
                        <div
                          key={tool.id}
                          className={`text-left w-full rounded-2xl border transition-all ${
                            isRunning
                              ? isLight
                                ? 'bg-blue-50 border-blue-400 shadow-sm'
                                : 'bg-blue-950/20 border-blue-500/40 shadow-sm'
                              : isFailed
                              ? isLight
                                ? 'bg-rose-50/70 border-rose-300'
                                : 'bg-rose-950/20 border-rose-500/30'
                              : isPending
                              ? isLight
                                ? 'bg-amber-50/70 border-amber-300'
                                : 'bg-amber-950/20 border-amber-500/30'
                              : isCompleted
                              ? isLight
                                ? 'bg-emerald-50/50 border-emerald-300'
                                : 'bg-emerald-950/15 border-emerald-500/20'
                              : isLight
                              ? 'bg-neutral-100 border-neutral-200'
                              : 'bg-white/[0.02] border-white/[0.06]'
                          } p-3`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {isRunning ? (
                                <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin shrink-0" />
                              ) : isFailed ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              ) : isCompleted ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <Terminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              <button
                                type="button"
                                onClick={() => toggleToolExpand(tool.id)}
                                className="flex items-center gap-1.5 text-xs font-mono font-medium truncate text-left cursor-pointer hover:underline"
                              >
                                <span className="truncate max-w-sm font-semibold">{cmdText}</span>
                                <ChevronRight
                                  className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 shrink-0 ${
                                    isExpanded ? 'rotate-90' : ''
                                  }`}
                                />
                              </button>
                            </div>

                            {/* Durum Rozeti ve Eylemler */}
                            <div className="flex items-center gap-2 shrink-0">
                              {isPending && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded-md font-sans font-medium bg-amber-500/20 text-amber-400">
                                    {t('chat.toolPending')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onResolveTool(msg.id, tool.id, true)}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-sans font-medium flex items-center gap-1 shadow-sm cursor-pointer transition-colors"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>{t('chat.toolConfirm')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onResolveTool(msg.id, tool.id, false)}
                                    className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-sans font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <X className="w-3 h-3" />
                                    <span>{t('chat.toolReject')}</span>
                                  </button>
                                </div>
                              )}

                              {isRunning && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md font-sans font-medium bg-blue-500/20 text-blue-300 flex items-center gap-1 animate-pulse">
                                  <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                                  {t('chat.toolRunning')}
                                </span>
                              )}

                              {isCompleted && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded-md font-sans font-medium bg-emerald-500/20 text-emerald-400">
                                    {t('chat.toolExecuted')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleToolExpand(tool.id)}
                                    className="text-[10px] text-neutral-400 hover:text-white cursor-pointer px-1 py-0.5 rounded hover:bg-white/[0.06]"
                                  >
                                    {isExpanded ? t('common.close') : t('chat.code')}
                                  </button>
                                </div>
                              )}

                              {isFailed && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded-md font-sans font-medium bg-rose-500/20 text-rose-400">
                                    {t('chat.toolFailed')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onResolveTool(msg.id, tool.id, true)}
                                    className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-[10px] font-sans font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <RotateCcw className="w-2.5 h-2.5" />
                                    <span>{t('chat.toolRetry')}</span>
                                  </button>
                                </div>
                              )}

                              {isRejected && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded-md font-sans font-medium bg-neutral-500/20 text-neutral-400">
                                    {t('chat.toolRejected')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onResolveTool(msg.id, tool.id, true)}
                                    className="text-[10px] text-blue-400 hover:underline cursor-pointer"
                                  >
                                    {t('chat.toolRetry')}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Tıklayınca Açılan Terminal Çıktı Çekmecesi (Stdout / Stderr Drawer) */}
                          {isExpanded && (
                            <div className="mt-2.5 pt-2 border-t border-white/[0.08] space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] text-neutral-400">
                                <span className="font-mono text-neutral-300 truncate max-w-md">$ {cmdText}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const out = tool.stdout || tool.result || tool.stderr || '';
                                    navigator.clipboard.writeText(out);
                                    showToast(t('chat.outputCopied'));
                                  }}
                                  className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span>{t('chat.copyOutput')}</span>
                                </button>
                              </div>

                              <div className="p-3 rounded-xl bg-black/85 border border-white/[0.08] font-mono text-[11px] text-neutral-200 overflow-x-auto max-h-56 leading-relaxed select-text">
                                {tool.stderr && (
                                  <div className="text-rose-400 mb-1 whitespace-pre-wrap">
                                    [STDERR]: {tool.stderr}
                                  </div>
                                )}
                                <div className="text-emerald-300/90 whitespace-pre-wrap">
                                  {tool.stdout || tool.result || t('chat.toolEmptyOutput')}
                                </div>
                                {tool.exitCode !== undefined && (
                                  <div className="text-[10px] text-neutral-500 mt-2 pt-1 border-t border-white/[0.04]">
                                    Exit Code: {tool.exitCode}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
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
                    <span>{formatModelName(activeBot?.modelId || 'gemini-3.8-flash')}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                  </button>

                  {/* Model Seçim Menüsü */}
                  {showModelPicker && (
                    <div
                      className={`absolute left-0 bottom-full mb-2 w-72 border rounded-2xl shadow-2xl p-2 z-50 backdrop-blur-xl ${
                        isLight
                          ? 'bg-white border-neutral-200 text-neutral-800'
                          : 'bg-[#101015] border-white/[0.1] text-neutral-100'
                      }`}
                    >
                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/[0.06] mb-1.5">
                        <span className="text-[10px] uppercase font-bold text-neutral-400">
                          {t('chat.models', { count: displayModels.length })}
                        </span>
                        <button
                          onClick={fetchLiveModels}
                          disabled={isFetchingModels}
                          className="text-[10px] text-blue-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-2.5 h-2.5 ${isFetchingModels ? 'animate-spin' : ''}`} />
                          <span>{t('chat.refreshModels')}</span>
                        </button>
                      </div>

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
                              activeBot?.modelId === m.id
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

                {/* Gönder Butonu */}
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={(!input.trim() && attachedImages.length === 0 && attachedDocs.length === 0) || isLoading}
                  className="w-8 h-8 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all shadow-md shadow-blue-600/30 cursor-pointer active:scale-95"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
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
