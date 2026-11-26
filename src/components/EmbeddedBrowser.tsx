import React, { useState, useEffect } from 'react';
import { X, ArrowLeft, ArrowRight, RotateCw, Search, ExternalLink, Globe } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';

interface EmbeddedBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export const EmbeddedBrowser: React.FC<EmbeddedBrowserProps> = ({
  isOpen,
  onClose,
  initialQuery = ''
}) => {
  const { t } = useTranslation();
  const [url, setUrl] = useState('https://www.google.com/webhp?igu=1');
  const [searchInput, setSearchInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (initialQuery.trim()) {
      const searchUrl = `https://www.google.com/search?igu=1&q=${encodeURIComponent(initialQuery.trim())}`;
      setUrl(searchUrl);
      setSearchInput(initialQuery.trim());
    }
  }, [initialQuery]);

  if (!isOpen) return null;

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;

    let target = searchInput.trim();
    if (target.startsWith('http://') || target.startsWith('https://')) {
      setUrl(target);
    } else {
      setUrl(`https://www.google.com/search?igu=1&q=${encodeURIComponent(target)}`);
    }
  };

  const handleQuickSearch = (query: string) => {
    setSearchInput(query);
    setUrl(`https://www.google.com/search?igu=1&q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="w-[440px] border-l border-white/[0.08] bg-[#0c0c10] flex flex-col h-full shrink-0 select-none z-30 shadow-2xl transition-all duration-300">
      {/* Tarayıcı Üst Çubuğu */}
      <div className="h-12 px-3 border-b border-white/[0.06] bg-[#09090d] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 text-neutral-400">
          <button
            type="button"
            onClick={() => {
              const ifr = document.getElementById('embedded-frame') as HTMLIFrameElement;
              ifr?.contentWindow?.history.back();
            }}
            className="p-1 hover:bg-white/[0.06] rounded text-neutral-400 hover:text-white"
            title={t('browser.back')}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const ifr = document.getElementById('embedded-frame') as HTMLIFrameElement;
              ifr?.contentWindow?.history.forward();
            }}
            className="p-1 hover:bg-white/[0.06] rounded text-neutral-400 hover:text-white"
            title={t('browser.forward')}
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const ifr = document.getElementById('embedded-frame') as HTMLIFrameElement;
              if (ifr) ifr.src = ifr.src;
            }}
            className="p-1 hover:bg-white/[0.06] rounded text-neutral-400 hover:text-white"
            title={t('browser.refresh')}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Adres & Arama Çubuğu */}
        <form onSubmit={handleNavigate} className="flex-1 relative">
          <Search className="w-3 h-3 text-neutral-500 absolute left-2.5 top-2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('browser.searchPlaceholder')}
            className="w-full bg-[#16161d] border border-white/[0.08] focus:border-white/30 rounded-lg pl-7 pr-3 py-1 text-xs text-white placeholder-neutral-500 outline-none font-mono"
          />
        </form>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => window.open(url, '_blank')}
            className="p-1.5 hover:bg-white/[0.06] rounded-lg text-neutral-400 hover:text-white"
            title={t('browser.openExternal')}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-white/[0.06] rounded-lg text-neutral-400 hover:text-white"
            title={t('browser.closeBrowser')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Hızlı Arama Butonları */}
      <div className="px-3 py-1.5 border-b border-white/[0.04] bg-[#09090d]/60 flex items-center gap-1.5 overflow-x-auto text-[10px]">
        <span className="text-neutral-500 font-medium shrink-0">Hızlı:</span>
        {['Google', 'GitHub', 'Python Docs', 'TypeScript Docs'].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => handleQuickSearch(tag)}
            className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white whitespace-nowrap"
          >
            {tag}
          </button>
        ))}
        <span className="ml-auto text-[9px] text-emerald-400/80 font-mono shrink-0">
          ● ~20MB RAM
        </span>
      </div>

      {/* Web Görüntüleyici Alanı */}
      <div className="flex-1 relative bg-white">
        <iframe
          id="embedded-frame"
          src={url}
          className="w-full h-full border-none"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          onLoad={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
};
