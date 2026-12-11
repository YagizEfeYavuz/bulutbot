import React, { useState, useEffect } from 'react';
import { ApiKeyConfig, ApiProvider, SystemAccessMode, ThemeMode, UpdateStatusPayload } from '../types';
import { McpService, McpServerConfig, COMPOSIO_SERVER_ID } from '../services/mcpService';
import { ComposioService, ComposioToolkit, AVAILABLE_COMPOSIO_TOOLKITS } from '../services/composioService';
import { BackupService } from '../services/backupService';
import { KnowledgeService, KnowledgeDocument } from '../services/knowledgeService';
import { CustomToolService, CustomTool } from '../services/customToolService';
import { UsageService } from '../services/usageService';
import { useTranslation } from '../i18n/I18nContext';
import { McpServersSection } from './settings/McpServersSection';
import {
  X,
  Key,
  Plus,
  Trash2,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
  Sparkles,
  Power,
  Server,
  Shield,
  Zap,
  Mail,
  GitBranch,
  Calendar,
  MessageSquare,
  CheckSquare,
  FileText,
  RefreshCw,
  ExternalLink,
  Globe,
  Download,
  Upload,
  RotateCcw
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  userName?: string;
  themeMode?: ThemeMode;
  onUpdateUserName?: (name: string) => void;
  systemAccessMode?: SystemAccessMode;
  onUpdateSystemAccessMode?: (mode: SystemAccessMode) => void;
  apiKeys: ApiKeyConfig[];
  onClose: () => void;
  onAddKey: (keyData: Omit<ApiKeyConfig, 'id' | 'createdAt'>) => void;
  onDeleteKey: (id: string) => void;
}

const PROVIDERS: { id: ApiProvider; label: string; icon: any; placeholder: string; defaultModel: string }[] = [
  { id: 'gemini', label: 'Google Gemini / AI Studio', icon: Sparkles, placeholder: 'AIzaSy...', defaultModel: 'gemini-3.8-flash' },
  { id: 'anthropic', label: 'Anthropic (Claude)', icon: Sparkles, placeholder: 'sk-ant-...', defaultModel: 'claude-3-7-sonnet-latest' },
  { id: 'openai', label: 'OpenAI (ChatGPT / GPT-4o / o3)', icon: Key, placeholder: 'sk-...', defaultModel: 'gpt-4o-mini' },
  { id: 'nvidia', label: 'Nvidia NIM (Nemotron / Llama)', icon: Sparkles, placeholder: 'nvapi-...', defaultModel: 'nvidia/llama-3.3-nemotron-super-49b-v1.5' },
  { id: 'groq', label: 'Groq API (LLaMA 3.3)', icon: Key, placeholder: 'gsk_...', defaultModel: 'llama-3.3-70b-versatile' },
  { id: 'openrouter', label: 'OpenRouter (Tüm Modeller)', icon: Key, placeholder: 'sk-or-...', defaultModel: 'google/gemini-2.0-flash-exp:free' },
  { id: 'ollama', label: 'Ollama (Yerel LLM)', icon: Server, placeholder: 'Gerekli değil (opsiyonel)', defaultModel: 'llama3:latest' },
  { id: 'lmstudio', label: 'LM Studio (Yerel LLM)', icon: Server, placeholder: 'Gerekli değil (opsiyonel)', defaultModel: 'local-model' }
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  userName = 'Kullanıcı',
  themeMode = 'dark',
  onUpdateUserName,
  systemAccessMode = 'permission_required',
  onUpdateSystemAccessMode,
  apiKeys,
  onClose,
  onAddKey,
  onDeleteKey
}) => {
  const { t, language, setLanguage } = useTranslation();
  const [localUserName, setLocalUserName] = useState(userName);
  const [localAccessMode, setLocalAccessMode] = useState<SystemAccessMode>(systemAccessMode);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>(() => McpService.getServers());

  // Composio Durumu
  const [composioKey, setComposioKey] = useState<string>(() => ComposioService.getApiKey());
  const [showComposioKey, setShowComposioKey] = useState(false);
  const [composioToolkits, setComposioToolkits] = useState<ComposioToolkit[]>(() => ComposioService.getToolkits());
  const [isTestingComposio, setIsTestingComposio] = useState(false);
  const [composioTestResult, setComposioTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Otomatik Güncelleme Durumu
  const electronApi = (window as any).bulutbotAPI;
  const appVersion: string = electronApi?.version || '1.0.0';
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload>({ status: 'idle', version: appVersion });

  useEffect(() => {
    if (!electronApi?.onUpdateStatus) return;
    const unsubscribe = electronApi.onUpdateStatus((payload: UpdateStatusPayload) => {
      setUpdateStatus(payload);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [electronApi]);

  const handleCheckUpdates = async () => {
    if (!electronApi?.checkForUpdates) {
      setUpdateStatus({ status: 'error', message: t('settings.updatesDevMode') });
      return;
    }
    setUpdateStatus({ status: 'checking' });
    const res = await electronApi.checkForUpdates();
    if (!res?.success) {
      setUpdateStatus({
        status: res?.devMode ? 'up-to-date' : 'error',
        version: res?.currentVersion || appVersion,
        message: res?.devMode ? t('settings.updatesDevMode') : res?.message
      });
    }
  };

  const handleDownloadUpdate = async () => {
    if (!electronApi?.downloadUpdate) return;
    setUpdateStatus((prev) => ({ ...prev, status: 'downloading', percent: 0 }));
    const res = await electronApi.downloadUpdate();
    if (!res?.success) {
      setUpdateStatus({ status: 'error', message: res?.message });
    }
  };

  const handleInstallUpdate = () => {
    electronApi?.installUpdate?.();
  };

  // Yedekleme & Geri Yükleme
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleExportBackup = () => {
    const json = BackupService.exportFullBackupJson();
    const dateTag = new Date().toISOString().slice(0, 10);
    BackupService.downloadTextFile(`bulutbot-yedek-${dateTag}.json`, json, 'application/json');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const res = BackupService.importFullBackupJson(content);
      if (res.success && res.counts) {
        setBackupMessage({
          ok: true,
          text: t('settings.importSuccess', {
            bots: String(res.counts.bots),
            conversations: String(res.counts.conversations)
          })
        });
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setBackupMessage({
          ok: false,
          text: t('settings.importError', { error: res.error || '' })
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Yerel Bilgi Tabanı (RAG)
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>(() => KnowledgeService.getDocuments());

  const handleUploadKnowledgeDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (content.trim()) {
        KnowledgeService.addDocument(file.name, content);
        setKnowledgeDocs(KnowledgeService.getDocuments());
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeleteKnowledgeDoc = (id: string) => {
    KnowledgeService.deleteDocument(id);
    setKnowledgeDocs(KnowledgeService.getDocuments());
  };

  // Özel Araç Eklentileri (Custom Tools)
  const [customTools, setCustomTools] = useState<CustomTool[]>(() => CustomToolService.getTools());
  const [toolName, setToolName] = useState('');
  const [toolCmd, setToolCmd] = useState('');
  const [toolDesc, setToolDesc] = useState('');

  const handleAddCustomTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolName.trim() || !toolCmd.trim()) return;
    CustomToolService.addTool({ name: toolName, commandTemplate: toolCmd, description: toolDesc });
    setCustomTools(CustomToolService.getTools());
    setToolName('');
    setToolCmd('');
    setToolDesc('');
  };

  const handleToggleCustomTool = (id: string) => {
    CustomToolService.toggleTool(id);
    setCustomTools(CustomToolService.getTools());
  };

  const handleDeleteCustomTool = (id: string) => {
    CustomToolService.deleteTool(id);
    setCustomTools(CustomToolService.getTools());
  };

  // Token & Kullanım İstatistikleri
  const [usageSummary, setUsageSummary] = useState(() => UsageService.getSummary());

  useEffect(() => {
    if (isOpen) {
      setUsageSummary(UsageService.getSummary());
    }
  }, [isOpen]);

  const handleResetUsage = () => {
    UsageService.resetUsage();
    setUsageSummary(UsageService.getSummary());
  };

  const isLight = themeMode === 'light';

  useEffect(() => {
    setLocalAccessMode(systemAccessMode);
  }, [systemAccessMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [provider, setProvider] = useState<ApiProvider>('gemini');
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [modelName, setModelName] = useState('gemini-3.8-flash');
  const [showKeyText, setShowKeyText] = useState(false);

  if (!isOpen) return null;

  const handleSaveComposio = async () => {
    ComposioService.setApiKey(composioKey);
    setIsTestingComposio(true);
    setComposioTestResult(null);
    const res = await McpService.testServer(COMPOSIO_SERVER_ID);
    setIsTestingComposio(false);
    setComposioTestResult({ success: res.success, message: res.message });
    setMcpServers(McpService.getServers());
  };

  const handleToggleToolkit = (tkId: string) => {
    ComposioService.toggleToolkit(tkId);
    setComposioToolkits(ComposioService.getToolkits());
  };

  const handleProviderChange = (p: ApiProvider) => {
    setProvider(p);
    const found = PROVIDERS.find((x) => x.id === p);
    if (found) {
      setModelName(found.defaultModel);
      setName(`${found.label} Bağlantısı`);
      if (p === 'ollama') {
        setEndpoint('http://localhost:11434');
        setKey('ollama');
      } else if (p === 'lmstudio') {
        setEndpoint('http://localhost:1234/v1');
        setKey('lm-studio');
      } else {
        setEndpoint('');
        if (key === 'ollama' || key === 'lm-studio') setKey('');
      }
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isLocal = provider === 'ollama' || provider === 'lmstudio';
    const effectiveKey = key.trim() || (provider === 'ollama' ? 'ollama' : provider === 'lmstudio' ? 'lm-studio' : '');
    if (!effectiveKey && !isLocal) return;

    const defaultLocalEndpoint =
      provider === 'ollama' ? 'http://localhost:11434' : provider === 'lmstudio' ? 'http://localhost:1234/v1' : undefined;

    onAddKey({
      name: name || `${provider.toUpperCase()} Bağlantısı`,
      provider,
      key: effectiveKey,
      endpoint: endpoint.trim() || defaultLocalEndpoint,
      modelName: modelName.trim() || undefined
    });

    setName('');
    setKey('');
    setEndpoint('');
    setShowAddForm(false);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none"
    >
      <div
        className={`border w-full max-w-xl rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden ${
          isLight ? 'bg-white border-neutral-200 text-neutral-900' : 'bg-[#12131a] border-white/[0.08] text-white'
        }`}
      >
        {/* Üst Bar */}
        <div className="p-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-xs">{t('settings.title')}</h3>
              <p className="text-[10px] text-neutral-400">{t('settings.subtitle')}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl text-neutral-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* COMPOSIO ENTEGRASYONU PANELİ */}
          <div
            className={`p-4 rounded-2xl border space-y-3.5 ${
              isLight ? 'bg-blue-50/50 border-blue-200' : 'bg-[#161722] border-blue-500/20'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-500">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-neutral-100 flex items-center gap-1.5">
                    <span>{t('settings.composioTitle')}</span>
                    <span className="text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-mono">
                      {t('settings.composioBadge')}
                    </span>
                  </h4>
                  <p className="text-[10px] text-neutral-400">
                    {t('settings.composioDesc')}
                  </p>
                </div>
              </div>

              <a
                href="https://app.composio.dev"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>{t('settings.getKey')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Composio API Key Girişi */}
            <div>
              <label className="text-[10px] font-semibold text-neutral-400 block mb-1">
                {t('settings.composioKeyLabel')}
              </label>
              <div className="relative flex items-center gap-2">
                <input
                  type={showComposioKey ? 'text' : 'password'}
                  value={composioKey}
                  onChange={(e) => setComposioKey(e.target.value)}
                  placeholder={t('settings.composioKeyPlaceholder')}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs border outline-none font-mono ${
                    isLight
                      ? 'bg-white border-neutral-300 text-neutral-900 focus:border-blue-500'
                      : 'bg-[#101016] border-white/10 text-white focus:border-blue-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowComposioKey(!showComposioKey)}
                  className="p-2 text-neutral-400 hover:text-white"
                >
                  {showComposioKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleSaveComposio}
                  disabled={isTestingComposio}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  {isTestingComposio ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>{isTestingComposio ? t('settings.verifying') : t('settings.verifyConnection')}</span>
                </button>
              </div>
            </div>

            {/* Composio Doğrulama Sonucu */}
            {composioTestResult && (
              <div
                className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                  composioTestResult.success
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{composioTestResult.message}</span>
              </div>
            )}

            {/* Etkin Araç Setleri (Toolkits) */}
            <div>
              <label className="text-[10px] font-semibold text-neutral-400 block mb-1.5">
                {t('settings.composioToolkitsLabel')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {composioToolkits.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => handleToggleToolkit(tk.id)}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                      tk.enabled
                        ? 'border-blue-500 bg-blue-500/10 text-white'
                        : 'border-white/[0.06] bg-white/[0.02] text-neutral-400 opacity-60'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${tk.enabled ? 'bg-emerald-400' : 'bg-neutral-600'}`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{tk.name}</div>
                      <div className="text-[9px] text-neutral-500 truncate">{tk.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Profil ve Bilgisayar Erişim Yetkisi & Dil Seçimi */}
          <div
            className={`p-4 rounded-2xl border space-y-3 ${
              isLight ? 'bg-neutral-50 border-neutral-200' : 'bg-[#161722] border-white/[0.06]'
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
              {t('settings.profileTitle')}
            </span>

            {/* Dil Seçimi (Language Switcher) */}
            <div className="pb-1">
              <label className="text-[11px] font-semibold text-neutral-400 block mb-1.5">
                {t('settings.languageLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage('tr')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    language === 'tr'
                      ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/20'
                      : isLight
                      ? 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                      : 'bg-[#101016] border-white/10 text-neutral-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t('settings.trOption')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    language === 'en'
                      ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/20'
                      : isLight
                      ? 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                      : 'bg-[#101016] border-white/10 text-neutral-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t('settings.enOption')}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-neutral-400 block mb-1">
                {t('settings.username')}
              </label>
              <input
                type="text"
                value={localUserName}
                onChange={(e) => setLocalUserName(e.target.value)}
                className={`w-full rounded-xl px-3 py-1.5 text-xs border outline-none ${
                  isLight
                    ? 'bg-white border-neutral-300 text-neutral-900'
                    : 'bg-[#101016] border-white/10 text-white'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLocalAccessMode('permission_required');
                  if (onUpdateSystemAccessMode) onUpdateSystemAccessMode('permission_required');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  localAccessMode === 'permission_required'
                    ? 'border-blue-500 bg-blue-500/10 text-white shadow'
                    : 'border-white/[0.06] bg-white/[0.02] text-neutral-400'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 font-semibold text-xs">
                  <Shield className="w-3.5 h-3.5 text-blue-400" />
                  <span>{t('settings.permissionAccess')}</span>
                </div>
                <p className="text-[10px] text-neutral-400">{t('settings.permissionAccessDesc')}</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLocalAccessMode('full_access');
                  if (onUpdateSystemAccessMode) onUpdateSystemAccessMode('full_access');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  localAccessMode === 'full_access'
                    ? 'border-amber-500 bg-amber-500/10 text-white shadow'
                    : 'border-white/[0.06] bg-white/[0.02] text-neutral-400'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 font-semibold text-xs">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('settings.fullAccess')}</span>
                </div>
                <p className="text-[10px] text-neutral-400">{t('settings.fullAccessDesc')}</p>
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  if (onUpdateUserName && localUserName.trim()) onUpdateUserName(localUserName.trim());
                  if (onUpdateSystemAccessMode) onUpdateSystemAccessMode(localAccessMode);
                  setSaveSuccess(true);
                  setTimeout(() => setSaveSuccess(false), 2000);
                }}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                {saveSuccess ? t('settings.saved') : t('settings.saveSettings')}
              </button>
            </div>
          </div>

          {/* Model Context Protocol (MCP) Ağ Geçidi */}
          <McpServersSection isLight={isLight} servers={mcpServers} onServersChanged={() => setMcpServers(McpService.getServers())} />

          {/* Kayıtlı API Anahtarları */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                {t('settings.apiKeysCount', { count: apiKeys.length })}
              </span>
              <button
                onClick={() => {
                  handleProviderChange('gemini');
                  setShowAddForm(true);
                }}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> {t('settings.newKey')}
              </button>
            </div>

            {showAddForm && (
              <form onSubmit={handleAddSubmit} className="p-3.5 rounded-2xl bg-black/30 border border-blue-500/30 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('settings.keyNamePlaceholder')}
                    className="w-full bg-[#121218] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <input
                    type="password"
                    required
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder={t('settings.keyValuePlaceholder')}
                    className="w-full bg-[#121218] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none font-mono"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1 text-xs text-neutral-400 hover:text-white"
                  >
                    {t('settings.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold"
                  >
                    {t('settings.save')}
                  </button>
                </div>
              </form>
            )}

            {apiKeys.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-black/20 border border-white/[0.06] flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Key className="w-3.5 h-3.5 text-blue-400" />
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      {item.name}
                      <span className="text-[9px] bg-white/10 text-neutral-300 px-1 py-0.2 rounded font-mono uppercase">
                        {item.provider}
                      </span>
                    </h4>
                    <p className="text-[10px] font-mono text-neutral-400">••••••••{item.key.slice(-4)}</p>
                  </div>
                </div>

                <button
                  onClick={() => onDeleteKey(item.id)}
                  className="p-1 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  title={t('common.delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Yerel Bilgi Tabanı (RAG) */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {t('settings.knowledgeTitle')}
                </h4>
                <p className="text-[10px] text-neutral-400">{t('settings.knowledgeDesc')}</p>
              </div>
              <label className="px-3 py-1.5 bg-blue-600/90 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0">
                <Plus className="w-3.5 h-3.5" />
                <span>{t('settings.uploadDoc')}</span>
                <input
                  type="file"
                  accept=".txt,.md,.json,.csv,.ts,.tsx,.js,.py,.log"
                  onChange={handleUploadKnowledgeDoc}
                  className="hidden"
                />
              </label>
            </div>
            {knowledgeDocs.length === 0 ? (
              <p className="text-[11px] text-neutral-500">{t('settings.noDocs')}</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {knowledgeDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/20 border border-white/[0.05] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate text-white">{doc.name}</span>
                      <span className="text-[10px] text-neutral-400 shrink-0">
                        ({t('settings.chunksCount', { count: String(doc.chunks.length) })})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteKnowledgeDoc(doc.id)}
                      className="p-1 text-neutral-400 hover:text-red-400 cursor-pointer"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Özel Araç Eklentileri (Custom Tools) */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
            }`}
          >
            <div>
              <h4 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t('settings.customToolsTitle')}
              </h4>
              <p className="text-[10px] text-neutral-400">{t('settings.customToolsDesc')}</p>
            </div>

            <form onSubmit={handleAddCustomTool} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                placeholder={t('settings.toolNamePlaceholder')}
                className={`rounded-xl px-2.5 py-1.5 text-xs border outline-none ${
                  isLight ? 'bg-white border-neutral-300 text-neutral-900' : 'bg-[#101016] border-white/10 text-white'
                }`}
              />
              <input
                type="text"
                value={toolCmd}
                onChange={(e) => setToolCmd(e.target.value)}
                placeholder={t('settings.toolCmdPlaceholder')}
                className={`rounded-xl px-2.5 py-1.5 text-xs border outline-none font-mono ${
                  isLight ? 'bg-white border-neutral-300 text-neutral-900' : 'bg-[#101016] border-white/10 text-white'
                }`}
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={toolDesc}
                  onChange={(e) => setToolDesc(e.target.value)}
                  placeholder={t('settings.toolDescPlaceholder')}
                  className={`flex-1 min-w-0 rounded-xl px-2.5 py-1.5 text-xs border outline-none ${
                    isLight ? 'bg-white border-neutral-300 text-neutral-900' : 'bg-[#101016] border-white/10 text-white'
                  }`}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {t('settings.addCustomTool')}
                </button>
              </div>
            </form>

            {customTools.length === 0 ? (
              <p className="text-[11px] text-neutral-500">{t('settings.noCustomTools')}</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {customTools.map((ct) => (
                  <div
                    key={ct.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/20 border border-white/[0.05] text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-white truncate">{ct.name}</span>
                        <span className="text-[10px] font-mono text-blue-400">[TOOL:CUSTOM:{ct.id}]</span>
                      </div>
                      <p className="text-[10px] font-mono text-neutral-400 truncate">{ct.commandTemplate}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCustomTool(ct.id)}
                        className={`p-1 rounded-lg cursor-pointer ${ct.enabled ? 'text-emerald-400' : 'text-neutral-500'}`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTool(ct.id)}
                        className="p-1 text-neutral-400 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Yedekleme & Geri Yükleme */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
            }`}
          >
            <div>
              <h4 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t('settings.backupTitle')}
              </h4>
              <p className="text-[10px] text-neutral-400">{t('settings.backupDesc')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-3 py-1.5 bg-blue-600/90 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('settings.exportBackup')}</span>
              </button>
              <label className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t('settings.importBackup')}</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
            {backupMessage && (
              <p className={`text-[11px] ${backupMessage.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {backupMessage.text}
              </p>
            )}
          </div>

          {/* Token & Kullanım İstatistikleri */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {t('settings.usageTitle')}
                </h4>
                <p className="text-[10px] text-neutral-400">{t('settings.usageDesc')}</p>
              </div>
              {usageSummary.totalMessages > 0 && (
                <button
                  type="button"
                  onClick={handleResetUsage}
                  className="px-2.5 py-1 bg-white/10 hover:bg-red-500/20 text-neutral-300 hover:text-red-300 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  {t('settings.resetUsage')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-black/20 border border-white/[0.05]">
                <div className="text-[10px] text-neutral-400">{t('settings.totalMessages')}</div>
                <div className="text-sm font-bold text-white">{usageSummary.totalMessages}</div>
              </div>
              <div className="p-2 rounded-xl bg-black/20 border border-white/[0.05]">
                <div className="text-[10px] text-neutral-400">{t('settings.totalTokens')}</div>
                <div className="text-sm font-bold text-blue-400">
                  {(usageSummary.totalInputTokens + usageSummary.totalOutputTokens).toLocaleString()}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/20 border border-white/[0.05]">
                <div className="text-[10px] text-neutral-400">{t('settings.estCost')}</div>
                <div className="text-sm font-bold text-emerald-400">
                  ${usageSummary.totalCostUsd.toFixed(4)}
                </div>
              </div>
            </div>

            {usageSummary.entries.length === 0 ? (
              <p className="text-[11px] text-neutral-500">{t('settings.noUsageYet')}</p>
            ) : (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {usageSummary.entries.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-black/20 text-[11px]"
                  >
                    <span className="text-white truncate">
                      {entry.botName} <span className="text-neutral-400">({entry.provider} / {entry.model})</span>
                    </span>
                    <span className="font-mono text-neutral-300 shrink-0 ml-2">
                      {(entry.inputTokens + entry.outputTokens).toLocaleString()} tok · ${entry.estimatedCostUsd.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Uygulama Güncellemeleri (Auto-Updater) */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {t('settings.updatesTitle')}
                </h4>
                <p className="text-[10px] text-neutral-400">
                  {t('settings.updatesVersion', { version: appVersion })}
                </p>
              </div>

              {updateStatus.status === 'available' && (
                <button
                  type="button"
                  onClick={handleDownloadUpdate}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('settings.downloadUpdate')}</span>
                </button>
              )}

              {updateStatus.status === 'downloaded' && (
                <button
                  type="button"
                  onClick={handleInstallUpdate}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('settings.installUpdate')}</span>
                </button>
              )}

              {(updateStatus.status === 'idle' || updateStatus.status === 'up-to-date' || updateStatus.status === 'error' || updateStatus.status === 'checking') && (
                <button
                  type="button"
                  onClick={handleCheckUpdates}
                  disabled={updateStatus.status === 'checking'}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${updateStatus.status === 'checking' ? 'animate-spin' : ''}`} />
                  <span>{updateStatus.status === 'checking' ? t('settings.checkingUpdates') : t('settings.checkUpdates')}</span>
                </button>
              )}
            </div>

            {updateStatus.status === 'available' && (
              <p className="text-[11px] text-blue-400 font-medium">
                {t('settings.updateAvailable', { version: updateStatus.version || '' })}
              </p>
            )}

            {updateStatus.status === 'downloading' && (
              <div className="space-y-1">
                <p className="text-[11px] text-blue-400">
                  {t('settings.downloadingUpdate', { percent: String(updateStatus.percent || 0) })}
                </p>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${updateStatus.percent || 0}%` }}
                  />
                </div>
              </div>
            )}

            {updateStatus.status === 'downloaded' && (
              <p className="text-[11px] text-emerald-400 font-medium">
                {t('settings.updateReady', { version: updateStatus.version || '' })}
              </p>
            )}

            {updateStatus.status === 'up-to-date' && (
              <p className="text-[11px] text-emerald-400">
                {updateStatus.message || t('settings.upToDate', { version: updateStatus.version || appVersion })}
              </p>
            )}

            {updateStatus.status === 'error' && updateStatus.message && (
              <p className="text-[11px] text-amber-400">{updateStatus.message}</p>
            )}
          </div>
        </div>

        {/* Alt Kapat Butonu */}
        <div className="p-3 border-t border-white/[0.06] flex items-center justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            {t('settings.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
