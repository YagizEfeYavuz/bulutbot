import React, { useState, useEffect } from 'react';
import { Bot, AvatarShape, AvatarColor, AvatarExpression, ThemeMode, SystemAccessMode } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { SHAPES_STUDIO, EXPRESSIONS_STUDIO, COLORS_STUDIO, ONBOARDING_TEMPLATES } from './OnboardingModal';
import { useTranslation } from '../i18n/I18nContext';
import {
  Download,
  ChevronDown,
  Palette,
  Package,
  Sliders,
  Check,
  X,
  Trash2,
  ShieldCheck,
  Zap,
  Bot as BotIcon
} from 'lucide-react';

interface BotModalProps {
  isOpen: boolean;
  botToEdit?: Bot | null;
  themeMode?: ThemeMode;
  onClose: () => void;
  onSave: (botData: Omit<Bot, 'id'>, id?: string) => void;
  onDelete?: (id: string) => void;
}

export const BotModal: React.FC<BotModalProps> = ({
  isOpen,
  botToEdit,
  themeMode = 'dark',
  onClose,
  onSave,
  onDelete
}) => {
  const { t } = useTranslation();
  const isDark = themeMode === 'dark';
  const [activeTab, setActiveTab] = useState<'studio' | 'templates' | 'settings'>('studio');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [avatarShape, setAvatarShape] = useState<AvatarShape>('circle');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>('black');
  const [avatarExpression, setAvatarExpression] = useState<AvatarExpression>('neutral');
  const [modelId, setModelId] = useState('gemini-3.8-flash');
  const [systemAccessMode, setSystemAccessMode] = useState<SystemAccessMode>('full_access');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (botToEdit) {
      setName(botToEdit.name);
      setRole(botToEdit.role);
      setSystemPrompt(botToEdit.systemPrompt);
      setAvatarShape(botToEdit.avatarShape);
      setAvatarColor(botToEdit.avatarColor);
      setAvatarExpression(botToEdit.avatarExpression || 'neutral');
      setModelId(botToEdit.modelId);
      setSystemAccessMode(botToEdit.systemAccessMode || 'full_access');
    } else {
      setName(t('bot.defaultBotName'));
      setRole(t('bot.defaultBotRole'));
      setSystemPrompt('');
      setAvatarShape('circle');
      setAvatarColor('black');
      setAvatarExpression('neutral');
      setModelId('gemini-3.8-flash');
      setSystemAccessMode('full_access');
    }
  }, [botToEdit, isOpen]);

  if (!isOpen) return null;

  const handleExportPng = () => {
    setExporting(true);
    try {
      const svgElement = document.getElementById('bot-modal-avatar-preview')?.querySelector('svg');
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
          downloadLink.download = `${name.toLowerCase().replace(/\s+/g, '_')}_avatar.png`;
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

  const handleSubmit = () => {
    if (!name.trim()) return;

    onSave(
      {
        name: name.trim(),
        role: role.trim() || 'Yardımcı Bot',
        systemPrompt: systemPrompt.trim() || `Sen ${name} adında bir yapay zeka asistanısın.`,
        avatarShape,
        avatarColor,
        avatarExpression,
        modelId,
        systemAccessMode,
        tools: { github: true, terminal: true, mail: true, webSearch: true, composio: true }
      },
      botToEdit?.id
    );
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex select-none font-sans overflow-hidden antialiased transition-colors duration-300 ${
        isDark ? 'bg-[#090a10] text-neutral-100' : 'bg-[#fcfcfd] text-slate-900'
      }`}
    >
      {/* 1. Sol Yüzen Menü (FareBot Konsol Dock) */}
      <div
        className={`absolute left-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-3 p-2 rounded-2xl transition-all duration-300 ${
          isDark
            ? 'bg-[#12141f]/95 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl'
            : 'bg-white border border-slate-200/90 shadow-[0_8px_24px_rgba(0,0,0,0.06)]'
        }`}
      >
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
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'settings'
              ? isDark
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'bg-[#0f172a] text-white shadow-sm'
              : isDark
              ? 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
              : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
          }`}
          title={t('bot.modelSecurityTab')}
        >
          <Sliders className="w-5 h-5" />
        </button>

        <div className={`pt-2 border-t mt-1 flex flex-col gap-1 items-center ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
          {botToEdit && onDelete && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t('bot.deleteConfirm', { name }))) {
                  onDelete(botToEdit.id);
                  onClose();
                }
              }}
              className={`p-2.5 rounded-xl transition-all cursor-pointer ${
                isDark ? 'text-neutral-400 hover:text-red-400 hover:bg-red-500/10' : 'text-slate-400 hover:text-red-500 hover:bg-red-50'
              }`}
              title={t('bot.deleteBot')}
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`p-2.5 rounded-xl transition-all cursor-pointer ${
              isDark ? 'text-neutral-400 hover:text-white hover:bg-white/[0.05]' : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
            }`}
            title={t('common.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 2. Merkez Tuval Alanı */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative overflow-hidden">
        {/* Ambient Aydınlatma */}
        <div
          className={`absolute w-96 h-96 rounded-full blur-[120px] pointer-events-none transition-all duration-700 ${
            isDark ? 'opacity-25' : 'opacity-15'
          }`}
          style={{
            backgroundColor: COLORS_STUDIO.find((c) => c.id === avatarColor)?.hex || '#3b82f6'
          }}
        />

        {activeTab === 'studio' && (
          <div className="flex flex-col items-center justify-center relative z-10">
            {/* Büyük Bot Önizlemesi */}
            <div id="bot-modal-avatar-preview" className="transform scale-125 mb-8 transition-transform duration-300">
              <AvatarRenderer
                shape={avatarShape}
                color={avatarColor}
                expression={avatarExpression}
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
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('bot.botNamePlaceholder')}
                className={`text-xl font-bold tracking-tight text-center bg-transparent border-b transition-all px-3 py-1 outline-none ${
                  isDark
                    ? 'text-white border-transparent hover:border-white/20 focus:border-blue-500'
                    : 'text-slate-800 border-transparent hover:border-slate-300 focus:border-slate-800'
                }`}
              />
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder={t('bot.rolePlaceholder')}
                className={`text-xs text-center bg-transparent border-b border-transparent outline-none mt-1 px-2 py-0.5 ${
                  isDark ? 'text-neutral-400 hover:border-white/20 focus:border-blue-500' : 'text-slate-400 hover:border-slate-300 focus:border-slate-500'
                }`}
              />
            </div>

            {/* PC Erişim Düzeyi & Kaydet Butonu */}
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

              <button
                type="button"
                onClick={handleSubmit}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-full shadow-lg shadow-blue-500/25 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>{t('bot.saveAndUpdate')}</span>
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
                    setName(tmpl.name);
                    setRole(tmpl.role);
                    setAvatarShape(tmpl.shape);
                    setAvatarColor(tmpl.color);
                    setAvatarExpression(tmpl.expression);
                    if (tmpl.systemPrompt) {
                      setSystemPrompt(tmpl.systemPrompt);
                    }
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

        {/* 3. Tab: Model, PC Erişimi & Prompt */}
        {activeTab === 'settings' && (
          <div
            className={`max-w-lg w-full p-6 rounded-3xl border shadow-2xl space-y-5 relative z-10 transition-colors ${
              isDark ? 'bg-[#121420] border-white/10' : 'bg-white border-slate-200'
            }`}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{t('bot.detailsHeading')}</h3>
                <p className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-slate-400'}`}>{t('bot.detailsSubheading')}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="text-xs font-bold text-blue-500 hover:underline cursor-pointer"
              >
                {t('common.close')}
              </button>
            </div>

            {/* Model Seçimi */}
            <div>
              <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1.5 ${isDark ? 'text-neutral-300' : 'text-slate-600'}`}>
                {t('bot.aiModel')}
              </label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder={t('bot.aiModelPlaceholder')}
                className={`w-full rounded-xl px-3.5 py-2 text-xs font-mono outline-none border transition-colors ${
                  isDark
                    ? 'bg-[#181a28] border-white/10 text-white focus:border-blue-500'
                    : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-800'
                }`}
              />
            </div>

            {/* Sistem Prompt */}
            <div>
              <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1.5 ${isDark ? 'text-neutral-300' : 'text-slate-600'}`}>
                {t('bot.systemPrompt')}
              </label>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder={t('bot.systemPromptPlaceholder')}
                rows={4}
                className={`w-full p-3 rounded-xl text-xs outline-none resize-none border transition-colors ${
                  isDark
                    ? 'bg-[#181a28] border-white/10 text-white focus:border-blue-500'
                    : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-800'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
            >
              {t('bot.saveSettingsReturn')}
            </button>
          </div>
        )}
      </div>

      {/* 3. Sağ Stüdyo Kontrol Paneli */}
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
            Şekil
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {SHAPES_STUDIO.map((s) => {
              const isSelected = avatarShape === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setAvatarShape(s.id)}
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
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM 2: Yüz İfadesi */}
        <div>
          <h4 className={`text-xs font-bold tracking-tight mb-3 ${isDark ? 'text-neutral-300' : 'text-slate-800'}`}>
            Yüz İfadesi
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {EXPRESSIONS_STUDIO.map((expr) => {
              const isSelected = avatarExpression === expr.id;
              return (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => setAvatarExpression(expr.id)}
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
                    {expr.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM 3: Renk */}
        <div>
          <h4 className={`text-xs font-bold tracking-tight mb-3 ${isDark ? 'text-neutral-300' : 'text-slate-800'}`}>
            Renk
          </h4>
          <div className="grid grid-cols-6 gap-2.5">
            {COLORS_STUDIO.map((c) => {
              const isSelected = avatarColor === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAvatarColor(c.id)}
                  className="p-1 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
                  title={c.label}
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
