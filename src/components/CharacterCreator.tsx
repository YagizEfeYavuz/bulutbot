import React, { useState } from 'react';
import { AvatarShape, AvatarColor, AvatarExpression, ThemeMode } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import {
  Download,
  ChevronDown,
  Palette,
  Package,
  Sliders,
  Check,
  X,
  Bot as BotIcon
} from 'lucide-react';
import { SHAPES_STUDIO, EXPRESSIONS_STUDIO, COLORS_STUDIO, ONBOARDING_TEMPLATES } from './OnboardingModal';
import { useTranslation } from '../i18n/I18nContext';

export const SHAPES_LIST = SHAPES_STUDIO;
export const EXPRESSIONS_LIST = EXPRESSIONS_STUDIO;
export const COLORS_LIST = COLORS_STUDIO;
export const BOT_SUGGESTIONS = ONBOARDING_TEMPLATES;

export interface CharacterCreatorProps {
  initialName?: string;
  initialRole?: string;
  initialShape?: AvatarShape;
  initialColor?: AvatarColor;
  initialExpression?: AvatarExpression;
  themeMode?: ThemeMode;
  onSave: (data: {
    name: string;
    role: string;
    shape: AvatarShape;
    color: AvatarColor;
    expression: AvatarExpression;
    systemPrompt?: string;
  }) => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  initialName = 'Yeni Bot',
  initialRole = 'Akıllı Asistan',
  initialShape = 'circle',
  initialColor = 'black',
  initialExpression = 'neutral',
  themeMode = 'dark',
  onSave,
  onClose
}) => {
  const { t } = useTranslation();
  const isDark = themeMode === 'dark';
  const [activeTab, setActiveTab] = useState<'studio' | 'templates' | 'prompt'>('studio');
  const [name, setName] = useState(initialName);
  const [role, setRole] = useState(initialRole);
  const [shape, setShape] = useState<AvatarShape>(initialShape);
  const [color, setColor] = useState<AvatarColor>(initialColor);
  const [expression, setExpression] = useState<AvatarExpression>(initialExpression);
  const [systemPrompt, setSystemPrompt] = useState('');
  const [exporting, setExporting] = useState(false);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleExportPng = () => {
    setExporting(true);
    try {
      const svgElement = document.getElementById('studio-creator-avatar')?.querySelector('svg');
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

  const handleSave = () => {
    onSave({
      name: name.trim() || 'Yeni Bot',
      role: role.trim() || 'Akıllı Asistan',
      shape,
      color,
      expression,
      systemPrompt
    });
    if (onClose) onClose();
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
          onClick={() => setActiveTab('prompt')}
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'prompt'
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

        {onClose && (
          <div className={`pt-2 border-t mt-1 ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
            <button
              type="button"
              onClick={onClose}
              className={`p-2.5 rounded-xl transition-all cursor-pointer ${
                isDark ? 'text-neutral-400 hover:text-red-400 hover:bg-red-500/10' : 'text-slate-400 hover:text-red-500 hover:bg-red-50'
              }`}
              title={t('common.close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Merkez Tuval Alanı */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative overflow-hidden">
        {/* Ambient Aydınlatma */}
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
            <div id="studio-creator-avatar" className="transform scale-125 mb-8 transition-transform duration-300">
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

            {/* Kaydet / Başlat Butonu */}
            <div className="mt-6 flex items-center gap-3">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-5 py-2.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                    isDark ? 'border-white/10 text-neutral-300 hover:bg-white/[0.05]' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t('common.cancel')}
                </button>
              )}

              <button
                type="button"
                onClick={handleSave}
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
                    setShape(tmpl.shape);
                    setColor(tmpl.color);
                    setExpression(tmpl.expression);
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

        {/* 3. Tab: Özel Sistem Talimatı */}
        {activeTab === 'prompt' && (
          <div
            className={`max-w-lg w-full p-6 rounded-3xl border shadow-2xl space-y-4 relative z-10 transition-colors ${
              isDark ? 'bg-[#121420] border-white/10' : 'bg-white border-slate-200'
            }`}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{t('bot.systemPrompt')}</h3>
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

            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={t('bot.systemPromptPlaceholder')}
              rows={6}
              className={`w-full p-3.5 rounded-2xl text-xs outline-none resize-none leading-relaxed font-sans border transition-colors ${
                isDark
                  ? 'bg-[#181a28] border-white/10 text-white placeholder-neutral-600 focus:border-blue-500'
                  : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-800'
              }`}
            />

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
                    {t(`shapes.${s.id}`)}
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
                    {t(`expressions.${expr.id}`)}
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
                  title={t(`colors.${c.id}`)}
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
