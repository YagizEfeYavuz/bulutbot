import React from 'react';
import { Bot, Minus, Square, X } from 'lucide-react';
import { ThemeMode } from '../types';
import { SystemService } from '../services/systemService';
import { useTranslation } from '../i18n/I18nContext';

interface TitleBarProps {
  themeMode?: ThemeMode;
  activeTitle?: string;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  themeMode = 'dark',
  activeTitle
}) => {
  const { t } = useTranslation();
  const isLight = themeMode === 'light';

  const handleMinimize = async () => {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowMinimize) {
      await window.bulutbotAPI.windowMinimize();
    } else {
      await SystemService.windowMinimize();
    }
  };

  const handleMaximize = async () => {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowMaximize) {
      await window.bulutbotAPI.windowMaximize();
    } else {
      await SystemService.windowMaximize();
    }
  };

  const handleClose = async () => {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowClose) {
      await window.bulutbotAPI.windowClose();
    } else {
      await SystemService.windowClose();
    }
  };

  return (
    <header
      data-testid="frameless-titlebar"
      data-app-region="drag"
      className={`h-9 w-full flex items-center justify-between px-3 select-none z-50 shrink-0 border-b transition-colors duration-150 app-drag-region ${
        isLight
          ? 'bg-[#f1f5f9] border-neutral-200/80 text-neutral-800'
          : 'bg-[#08080b] border-white/[0.05] text-neutral-300'
      }`}
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Sol: Logo ve Dinamik Uygulama Başlığı */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-5 h-5 rounded-md bg-blue-600 flex items-center justify-center text-white shadow-xs">
          <Bot className="w-3 h-3" />
        </div>
        <span className={`text-xs font-black tracking-tight ${isLight ? 'text-neutral-900' : 'text-white'}`}>
          BULUT<span className="text-blue-500">BOT</span>
        </span>
        {activeTitle && (
          <>
            <span className="text-neutral-500 text-[10px]">/</span>
            <span className="text-[11px] text-neutral-400 font-medium truncate max-w-[200px]">
              {activeTitle}
            </span>
          </>
        )}
      </div>

      {/* Merkez: Sürüklenebilir alan / İpucu */}
      <div className="flex-1 h-full mx-4" />

      {/* Sağ: Pencere Eylem Butonları */}
      <div
        data-testid="window-controls-container"
        data-app-region="no-drag"
        className="flex items-center h-full -mr-3 app-no-drag"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          data-testid="window-minimize-btn"
          onClick={handleMinimize}
          title={t('titlebar.minimize')}
          className={`h-9 w-11 flex items-center justify-center transition-colors cursor-pointer ${
            isLight
              ? 'hover:bg-neutral-200/80 text-neutral-600 hover:text-neutral-900'
              : 'hover:bg-white/[0.08] text-neutral-400 hover:text-white'
          }`}
          aria-label="Küçült"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          data-testid="window-maximize-btn"
          onClick={handleMaximize}
          title={t('titlebar.maximize')}
          className={`h-9 w-11 flex items-center justify-center transition-colors cursor-pointer ${
            isLight
              ? 'hover:bg-neutral-200/80 text-neutral-600 hover:text-neutral-900'
              : 'hover:bg-white/[0.08] text-neutral-400 hover:text-white'
          }`}
          aria-label="Büyüt"
        >
          <Square className="w-3 h-3" />
        </button>

        <button
          type="button"
          data-testid="window-close-btn"
          onClick={handleClose}
          title={t('titlebar.close')}
          className={`h-9 w-11 flex items-center justify-center transition-colors cursor-pointer hover:bg-rose-600 hover:text-white ${
            isLight
              ? 'text-neutral-600'
              : 'text-neutral-400'
          }`}
          aria-label="Kapat"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
