import React, { useState } from 'react';
import { AvatarShape, AvatarColor, AvatarExpression, ApiProvider, ThemeMode, SystemAccessMode } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { ApiService } from '../services/apiService';
import { SystemService } from '../services/systemService';
import { useTranslation } from '../i18n/I18nContext';
import {
  Download,
  ChevronDown,
  Palette,
  Package,
  Sliders,
  ShieldCheck,
  Zap,
  ArrowRight,
  Check,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  KeyRound,
  Bot as BotIcon
} from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  themeMode?: ThemeMode;
  onComplete: (data: {
    userName?: string;
    botName: string;
    shape: AvatarShape;
    color: AvatarColor;
    expression?: AvatarExpression;
    apiKey: string;
    provider: ApiProvider;
    modelName: string;
    systemAccessMode?: SystemAccessMode;
  }) => void;
}

export const SHAPES_STUDIO: { id: AvatarShape; label: string }[] = [
  { id: 'circle', label: 'Daire' },
  { id: 'pebble', label: 'Çakıl' },
  { id: 'squircle', label: 'Yuvarlak Kare' },
  { id: 'capsule', label: 'Kapsül' },
  { id: 'triangle', label: 'Üçgen' },
  { id: 'hexagon', label: 'Altıgen' },
  { id: 'cloud', label: 'Bulut' },
  { id: 'droplet', label: 'Damla' },
  { id: 'star', label: 'Yıldız' },
  { id: 'diamond', label: 'Elmas' },
  { id: 'shield', label: 'Kalkan' },
  { id: 'chip', label: 'Çip' }
];

export const EXPRESSIONS_STUDIO: { id: AvatarExpression; label: string }[] = [
  { id: 'neutral', label: 'Nötr' },
  { id: 'attentive', label: 'Dikkatli' },
  { id: 'surprised', label: 'Şaşkın' },
  { id: 'excited', label: 'Heyecanlı' },
  { id: 'happy', label: 'Mutlu' },
  { id: 'laughing', label: 'Gülen' },
  { id: 'angry', label: 'Kızgın' },
  { id: 'sad', label: 'Üzgün' },
  { id: 'scared', label: 'Korkmuş' },
  { id: 'suspicious', label: 'Şüpheci' },
  { id: 'confused', label: 'Kararsız' },
  { id: 'curious', label: 'Meraklı' },
  { id: 'proud', label: 'Gururlu' },
  { id: 'shy', label: 'Utangaç' },
  { id: 'unimpressed', label: 'Tepkisiz' },
  { id: 'sleepy', label: 'Uykulu' }
];

export const COLORS_STUDIO: { id: AvatarColor; label: string; hex: string }[] = [
  { id: 'black', label: 'Siyah', hex: '#18181b' },
  { id: 'brown', label: 'Kahverengi', hex: '#78350f' },
  { id: 'red', label: 'Kırmızı', hex: '#ef4444' },
  { id: 'orange', label: 'Turuncu', hex: '#f97316' },
  { id: 'yellow', label: 'Sarı', hex: '#eab308' },
  { id: 'green', label: 'Yeşil', hex: '#10b981' },
  { id: 'mint', label: 'Nane', hex: '#14b8a6' },
  { id: 'blue', label: 'Mavi', hex: '#3b82f6' },
  { id: 'purple', label: 'Mor', hex: '#8b5cf6' },
  { id: 'pink', label: 'Pembe', hex: '#ec4899' },
  { id: 'grey', label: 'Gri', hex: '#9ca3af' },
  { id: 'white', label: 'Beyaz', hex: '#f4f4f5' }
];

export const ONBOARDING_TEMPLATES = [
  {
    name: 'Bulut Bot',
    role: 'Otonom Asistan',
    shape: 'cloud' as AvatarShape,
    color: 'blue' as AvatarColor,
    expression: 'happy' as AvatarExpression,
    systemPrompt: 'Sen Bulut Bot adında yerel ve otonom bir yapay zeka asistanısın. Kullanıcıya nazik, doğrudan ve net çözümler sunarsın.'
  },
  {
    name: 'Sunum Mimarı',
    role: 'Sunum & Tasarım',
    shape: 'squircle' as AvatarShape,
    color: 'blue' as AvatarColor,
    expression: 'proud' as AvatarExpression,
    systemPrompt: 'Sen Sunum Mimarı adında profesyonel slayt, görsel tasarım ve sunum kurgusu uzmanısın.'
  },
  {
    name: 'Kod Mimarı',
    role: 'Yazılım & Mimari',
    shape: 'chip' as AvatarShape,
    color: 'green' as AvatarColor,
    expression: 'attentive' as AvatarExpression,
    systemPrompt: 'Sen Kod Mimarı adında temiz kod, modern yazılım mimarisi, hata ayıklama ve sistem geliştirme uzmanısın.'
  },
  {
    name: 'Gece Nöbetçisi',
    role: 'Gece Taraması & Güvenlik',
    shape: 'cloud' as AvatarShape,
    color: 'orange' as AvatarColor,
    expression: 'attentive' as AvatarExpression,
    systemPrompt: 'Sen Gece Nöbetçisi adında sistem izleme, sunucu sağlık kontrolleri ve güvenlik logları uzmanısın.'
  },
  {
    name: 'Posta Düzenleyici',
    role: 'E-posta & İletişim',
    shape: 'droplet' as AvatarShape,
    color: 'pink' as AvatarColor,
    expression: 'happy' as AvatarExpression,
    systemPrompt: 'Sen Posta Düzenleyici adında resmi yazışmalar, e-posta yönetimi ve görev koordinasyonu uzmanısın.'
  },
  {
    name: 'Araştırma Analisti',
    role: 'Web & Bilgi Analizi',
    shape: 'hexagon' as AvatarShape,
    color: 'purple' as AvatarColor,
    expression: 'curious' as AvatarExpression,
    systemPrompt: 'Sen Araştırma Analisti adında güncel web araştırmaları, kaynak taraması ve sentez uzmanısın.'
  }
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  themeMode = 'dark',
  onComplete
}) => {
  const { t } = useTranslation();
  const isDark = themeMode === 'dark';
  const [activeTab, setActiveTab] = useState<'studio' | 'templates' | 'settings'>('studio');

  // Bot durumu
  const [userName, setUserName] = useState('');
  const [botName, setBotName] = useState('Bulut Bot');
  const [shape, setShape] = useState<AvatarShape>('cloud');
  const [color, setColor] = useState<AvatarColor>('blue');
  const [expression, setExpression] = useState<AvatarExpression>('happy');

  // Sistem kullanıcı adını otomatik çek
  React.useEffect(() => {
    SystemService.getSystemInfo().then((info) => {
      if (info?.username?.trim()) {
        setUserName(info.username.trim());
      } else {
        setUserName('Kullanıcı');
      }
    }).catch(() => {
      setUserName('Kullanıcı');
    });
  }, []);

  // PC Erişim Modu
  const [systemAccessMode, setSystemAccessMode] = useState<SystemAccessMode>('full_access');

  // API Durumu (ZORUNLU)
  const [provider, setProvider] = useState<ApiProvider>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [modelName, setModelName] = useState('');
  const [showKey, setShowKey] = useState(false);

  // Canlı Model Çekme ve Doğrulama
  const [fetchedModels, setFetchedModels] = useState<{ id: string; name: string; description?: string }[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isKeyValidated, setIsKeyValidated] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (!isOpen) return null;

  const handleExportPng = () => {
    setExporting(true);
    try {
      const svgElement = document.getElementById('onboarding-avatar-preview')?.querySelector('svg');
      if (!svgElement) return;

      const svgData = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        if (ctx) {
          ctx.clearRect(0, 0, 512, 512);
          ctx.drawImage(img, 0, 0, 512, 512);
          const pngUrl = canvas.toDataURL('image/png');
          const downloadLink = document.createElement('a');
          downloadLink.download = `${botName.toLowerCase().replace(/\s+/g, '_')}_avatar.png`;
          downloadLink.href = pngUrl;
          downloadLink.click();
        }
        setExporting(false);
      };

      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    } catch (e) {
      console.error('Export error:', e);
      setExporting(false);
    }
  };

  const handleFetchModels = async () => {
    if (!apiKey.trim()) {
      setApiError('Lütfen devam etmek için geçerli bir API anahtarı girin.');
      return false;
    }
    setIsFetchingModels(true);
    setApiError(null);

    try {
      const list = await ApiService.fetchProviderModels(provider, apiKey.trim(), endpoint.trim() || undefined);

      setFetchedModels(list);
      setIsKeyValidated(true);
      if (list.length > 0) {
        const preferred = list.find((m) => m.id.includes('flash') || m.id.includes('sonnet') || m.id.includes('4o')) || list[0];
        setModelName(preferred.id);
      }
      return true;
    } catch (err: any) {
      setApiError(err.message || 'API anahtarı doğrulanamadı. Lütfen kontrol edin.');
      setIsKeyValidated(false);
      return false;
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleFinish = async () => {
    // API KEY ZORUNLULUĞU KONTROLÜ
    if (!apiKey.trim()) {
      setActiveTab('settings');
      setApiError('BulutBot\'u başlatmak için geçerli bir API anahtarı girilmesi zorunludur.');
      return;
    }

    if (!isKeyValidated || fetchedModels.length === 0) {
      const ok = await handleFetchModels();
      if (!ok) {
        setActiveTab('settings');
        return;
      }
    }

    onComplete({
      userName: userName.trim() || 'Kullanıcı',
      botName: botName.trim() || 'Bulut Bot',
      shape,
      color,
      expression,
      systemAccessMode,
      apiKey: apiKey.trim(),
      provider,
      modelName: modelName || (fetchedModels[0]?.id ?? 'gemini-3.8-flash')
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex select-none font-sans overflow-hidden antialiased transition-colors duration-300 ${
        isDark ? 'bg-[#090a10] text-neutral-100' : 'bg-[#fcfcfd] text-slate-900'
      }`}
    >
      {/* 1. Sol Yüzen Menü (BulutBot Konsol Dock) */}
      <div
        className={`absolute left-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-3 p-2 rounded-2xl transition-all duration-300 ${
          isDark
            ? 'bg-[#12141f]/95 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl'
            : 'bg-white border border-slate-200/90 shadow-[0_8px_24px_rgba(0,0,0,0.06)]'
        }`}
      >
        {/* BulutBot Stüdyo Rozeti */}
        <div className={`p-2 rounded-xl flex items-center justify-center ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
          <BotIcon className="w-5 h-5" />
        </div>

        <div className={`w-6 h-[1px] ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />

        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'studio'
              ? isDark
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'bg-[#0f172a] text-white shadow-sm'
              : isDark
              ? 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
              : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
          }`}
          title={t('bot.studioTab')}
        >
          <Palette className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'templates'
              ? isDark
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'bg-[#0f172a] text-white shadow-sm'
              : isDark
              ? 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
              : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
          }`}
          title={t('bot.templatesTab')}
        >
          <Package className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`p-2.5 rounded-xl relative transition-all cursor-pointer ${
            activeTab === 'settings'
              ? isDark
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'bg-[#0f172a] text-white shadow-sm'
              : !apiKey.trim()
              ? isDark
                ? 'text-amber-400 bg-amber-500/10 hover:bg-amber-500/20'
                : 'text-amber-600 bg-amber-50 hover:bg-amber-100'
              : isDark
              ? 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
              : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
          }`}
          title={t('bot.modelSecurityTab')}
        >
          <Sliders className="w-5 h-5" />
          {!apiKey.trim() && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
          )}
        </button>
      </div>

      {/* 2. Merkez Tuval Alanı */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative overflow-hidden">
        {/* BulutBot Ambient Aydınlatması (Arka plan vurgusu) */}
        <div
          className={`absolute w-96 h-96 rounded-full blur-[120px] pointer-events-none transition-all duration-700 ${
            isDark ? 'opacity-25' : 'opacity-15'
          }`}
          style={{
            backgroundColor: COLORS_STUDIO.find((c) => c.id === color)?.hex || '#3b82f6'
          }}
        />

        {activeTab === 'studio' && (
          <div className="flex flex-col items-center justify-center relative z-10">
            {/* Büyük Bot Önizlemesi */}
            <div id="onboarding-avatar-preview" className="transform scale-125 mb-8 transition-transform duration-300">
              <AvatarRenderer
                shape={shape}
                color={color}
                expression={expression}
                size="2xl"
                animate={true}
              />
            </div>

            {/* PNG Olarak Dışa Aktar Butonu */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPng}
                disabled={exporting}
                className={`pl-4 pr-3 py-2.5 rounded-full flex items-center gap-2 text-xs font-semibold shadow-md active:scale-95 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                    : 'bg-[#0f172a] hover:bg-slate-800 text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting ? t('bot.saving') : t('bot.exportPng')}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60 ml-0.5" />
              </button>
            </div>

            {/* Bot İsmi ve Giriş Alanı */}
            <div className="mt-8 flex flex-col items-center">
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                placeholder={t('bot.botNamePlaceholder')}
                className={`text-xl font-bold tracking-tight text-center bg-transparent border-b transition-all px-3 py-1 outline-none ${
                  isDark
                    ? 'text-white border-transparent hover:border-white/20 focus:border-blue-500'
                    : 'text-slate-800 border-transparent hover:border-slate-300 focus:border-slate-800'
                }`}
              />
              <div className="flex items-center gap-1.5 mt-1">
                <span className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-slate-400'}`}>{t('common.user')}:</span>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder={t('common.user')}
                  className={`text-xs font-semibold bg-transparent border-b outline-none px-1 py-0.5 text-center transition-colors ${
                    isDark ? 'text-blue-400 border-white/10 hover:border-blue-500 focus:border-blue-500' : 'text-blue-600 border-slate-200 hover:border-slate-400 focus:border-slate-600'
                  }`}
                />
              </div>
            </div>

            {/* PC Erişim Düzeyi & Başlat Butonu */}
            <div className="mt-6 flex items-center gap-3">
              <div
                className={`flex items-center p-1 rounded-full border text-xs transition-colors ${
                  isDark
                    ? 'bg-[#151724] border-white/10'
                    : 'bg-slate-100 border-slate-200/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSystemAccessMode('permission_required')}
                  className={`px-3 py-1.5 rounded-full font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    systemAccessMode === 'permission_required'
                      ? isDark
                        ? 'bg-blue-600 text-white font-semibold shadow-xs'
                        : 'bg-white text-slate-900 shadow-xs font-semibold'
                      : isDark
                      ? 'text-neutral-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title={t('bot.permissionTitle')}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                  <span>{t('bot.permissionLabel')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSystemAccessMode('full_access')}
                  className={`px-3 py-1.5 rounded-full font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    systemAccessMode === 'full_access'
                      ? 'bg-amber-500 text-white shadow-xs font-semibold'
                      : isDark
                      ? 'text-neutral-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title={t('bot.fullAccessTitle')}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{t('bot.fullAccessLabel')}</span>
                </button>
              </div>

              {/* Botu Başlat Butonu (API Key Kontrollü) */}
              <button
                type="button"
                onClick={handleFinish}
                className={`px-6 py-2.5 text-xs font-bold rounded-full shadow-lg active:scale-95 transition-all cursor-pointer flex items-center gap-2 ${
                  !apiKey.trim()
                    ? isDark
                      ? 'bg-amber-600/80 hover:bg-amber-600 text-white shadow-amber-600/20'
                      : 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/25'
                    : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/25'
                }`}
              >
                {!apiKey.trim() ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('bot.modelSecurityTab')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('bot.saveAndUpdate')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 2. Tab: Şablonlar */}
        {activeTab === 'templates' && (
          <div
            className={`max-w-md w-full p-6 rounded-3xl border shadow-2xl space-y-4 relative z-10 transition-colors ${
              isDark ? 'bg-[#121420] border-white/10' : 'bg-white border-slate-200'
            }`}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
              <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{t('bot.templatesHeading')}</h3>
              <span className={`text-xs ${isDark ? 'text-neutral-400' : 'text-slate-400'}`}>{t('bot.templatesSubheading')}</span>
            </div>
            <div className="space-y-2.5">
              {ONBOARDING_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.name}
                  type="button"
                  onClick={() => {
                    setBotName(tmpl.name);
                    setShape(tmpl.shape);
                    setColor(tmpl.color);
                    setExpression(tmpl.expression);
                    setActiveTab('studio');
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left cursor-pointer ${
                    isDark
                      ? 'border-white/10 bg-white/[0.02] hover:border-blue-500 hover:bg-white/[0.05]'
                      : 'border-slate-200/80 hover:border-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <AvatarRenderer shape={tmpl.shape} color={tmpl.color} expression={tmpl.expression} size="sm" animate={false} />
                    <div>
                      <div className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{tmpl.name}</div>
                      <div className={`text-[10px] ${isDark ? 'text-neutral-400' : 'text-slate-400'}`}>{tmpl.role}</div>
                    </div>
                  </div>
                  <span className="text-xs text-blue-500 font-semibold">{t('bot.applyTemplate')}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`w-full py-2 text-xs font-semibold border rounded-xl cursor-pointer ${
                isDark
                  ? 'border-white/10 text-neutral-300 hover:bg-white/[0.05]'
                  : 'border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('bot.backToStudio')}
            </button>
          </div>
        )}

        {/* 3. Tab: API Anahtarı & PC Erişimi (Zorunlu Kapı) */}
        {activeTab === 'settings' && (
          <div
            className={`max-w-lg w-full p-6 rounded-3xl border shadow-2xl space-y-5 relative z-10 transition-colors ${
              isDark ? 'bg-[#121420] border-white/10' : 'bg-white border-slate-200'
            }`}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
              <div>
                <h3 className={`text-sm font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  <KeyRound className="w-4 h-4 text-blue-500" />
                  <span>API Anahtarı ve Sistem Ayarları</span>
                </h3>
                <p className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-slate-400'}`}>
                  BulutBot'un çalışması için bir API anahtarı girilmesi zorunludur.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="text-xs font-bold text-blue-500 hover:underline cursor-pointer"
              >
                Geri
              </button>
            </div>

            {/* API Anahtarı Alanı (Zorunlu) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-neutral-300' : 'text-slate-600'}`}>
                  <span>API Anahtarı</span>
                  <span className="text-[10px] text-red-500 font-bold">* Zorunlu</span>
                </label>
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setIsKeyValidated(false);
                    setApiError(null);
                  }}
                  placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-xs outline-none pr-10 font-mono border transition-colors ${
                    isDark
                      ? 'bg-[#181a28] border-white/10 text-white placeholder-neutral-600 focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-800'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${
                    isDark ? 'text-neutral-400 hover:text-neutral-200' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Sağlayıcı Seçimi */}
            <div>
              <label className={`block text-[11px] font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}>
                Model Sağlayıcı
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProvider('gemini');
                    setFetchedModels([]);
                    setIsKeyValidated(false);
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    provider === 'gemini'
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400 font-bold'
                      : isDark
                      ? 'border-white/10 bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Google Gemini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProvider('anthropic');
                    setFetchedModels([]);
                    setIsKeyValidated(false);
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    provider === 'anthropic'
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400 font-bold'
                      : isDark
                      ? 'border-white/10 bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Anthropic (Claude)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProvider('openai');
                    setFetchedModels([]);
                    setIsKeyValidated(false);
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    provider === 'openai'
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400 font-bold'
                      : isDark
                      ? 'border-white/10 bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  OpenAI
                </button>
              </div>
            </div>

            {/* Model Doğrulama Butonu */}
            {apiKey.trim() && (
              <button
                type="button"
                onClick={handleFetchModels}
                disabled={isFetchingModels}
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-neutral-200'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetchingModels ? 'animate-spin text-blue-400' : ''}`} />
                <span>{isFetchingModels ? 'Modeller Çekiliyor...' : isKeyValidated ? `✓ ${fetchedModels.length} Model Doğrulandı` : 'Modelleri Doğrula'}</span>
              </button>
            )}

            {apiError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{apiError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleFinish}
              disabled={!apiKey.trim() || isFetchingModels}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all"
            >
              Kaydet ve BulutBot'u Başlat
            </button>
          </div>
        )}
      </div>

      {/* 3. Sağ Stüdyo Kontrol Paneli (Şekil, Yüz İfadesi, Renk) */}
      <div
        className={`w-[360px] border-l p-6 overflow-y-auto space-y-6 shrink-0 transition-colors duration-300 ${
          isDark
            ? 'bg-[#0d0e15] border-white/[0.08] shadow-[-8px_0_32px_rgba(0,0,0,0.5)]'
            : 'bg-white border-slate-200/80 shadow-[-4px_0_24px_rgba(0,0,0,0.02)]'
        }`}
      >
        {/* BÖLÜM 1: Şekil */}
        <div>
          <h4 className={`text-xs font-bold tracking-tight mb-3 ${isDark ? 'text-neutral-300' : 'text-slate-800'}`}>
            {t('bot.shape')}
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {SHAPES_STUDIO.map((s) => {
              const isSelected = shape === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShape(s.id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'border-2 border-blue-500 bg-blue-500/10 shadow-xs'
                        : 'border-2 border-slate-800 bg-slate-50/50 shadow-xs'
                      : isDark
                      ? 'border border-transparent hover:border-white/10 hover:bg-white/[0.03]'
                      : 'border border-transparent hover:border-slate-200 hover:bg-slate-50/40'
                  }`}
                >
                  <div className="w-7 h-7 flex items-center justify-center">
                    <AvatarRenderer shape={s.id} color={isDark ? 'white' : 'black'} expression="neutral" size="xs" animate={false} />
                  </div>
                  <span className={`text-[10px] font-medium tracking-tight text-center ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}>
                    {t(('shapes.' + s.id) as any) || s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM 2: Yüz İfadesi */}
        <div>
          <h4 className={`text-xs font-bold tracking-tight mb-3 ${isDark ? 'text-neutral-300' : 'text-slate-800'}`}>
            {t('bot.expression')}
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {EXPRESSIONS_STUDIO.map((expr) => {
              const isSelected = expression === expr.id;
              return (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => setExpression(expr.id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'border-2 border-blue-500 bg-blue-500/10 shadow-xs'
                        : 'border-2 border-slate-800 bg-slate-50/50 shadow-xs'
                      : isDark
                      ? 'border border-transparent hover:border-white/10 hover:bg-white/[0.03]'
                      : 'border border-transparent hover:border-slate-200 hover:bg-slate-50/40'
                  }`}
                >
                  <div className="w-7 h-7 flex items-center justify-center">
                    <AvatarRenderer shape="circle" color={isDark ? 'white' : 'black'} expression={expr.id} size="xs" animate={false} />
                  </div>
                  <span className={`text-[10px] font-medium tracking-tight text-center ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}>
                    {t(('expressions.' + expr.id) as any) || expr.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM 3: Renk */}
        <div>
          <h4 className={`text-xs font-bold tracking-tight mb-3 ${isDark ? 'text-neutral-300' : 'text-slate-800'}`}>
            {t('bot.color')}
          </h4>
          <div className="grid grid-cols-6 gap-2.5">
            {COLORS_STUDIO.map((c) => {
              const isSelected = color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  className="p-1 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
                  title={t(('colors.' + c.id) as any) || c.label}
                >
                  <span
                    className={`w-7 h-7 rounded-full shadow-xs transition-all ${
                      isSelected
                        ? isDark
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0d0e15]'
                          : 'ring-2 ring-slate-800 ring-offset-2'
                        : isDark
                        ? 'border border-white/20'
                        : 'border border-slate-200'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
