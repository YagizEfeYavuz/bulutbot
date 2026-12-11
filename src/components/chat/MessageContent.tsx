import React, { useState, useRef, useEffect } from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

// Sohbet mesajı içeriği: yazma animasyonu, markdown/kod bloğu ayrıştırma ve satır içi biçimlendirme.

export const AnimatedBotMessage: React.FC<{
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  renderContent: (text: string) => React.ReactNode;
}> = ({ content, timestamp, isStreaming = false, renderContent }) => {
  const isTestEnv = typeof import.meta !== 'undefined' && (import.meta as any).env?.MODE === 'test';
  const wasStreamedRef = useRef(isStreaming);
  if (isStreaming) {
    wasStreamedRef.current = true;
  }
  const isRecent = Date.now() - timestamp < 4000;
  const shouldAnimate = !isTestEnv && !isStreaming && !wasStreamedRef.current && isRecent && content.length > 0;
  const [visibleLen, setVisibleLen] = useState<number>(() => (shouldAnimate ? 0 : content.length));

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleLen(content.length);
      return;
    }
    setVisibleLen(0);
    const step = Math.max(4, Math.ceil(content.length / 45));
    const timer = window.setInterval(() => {
      setVisibleLen((prev) => {
        if (prev + step >= content.length) {
          window.clearInterval(timer);
          return content.length;
        }
        return prev + step;
      });
    }, 16);
    return () => window.clearInterval(timer);
  }, [content, shouldAnimate]);

  return (
    <>
      {renderContent(isStreaming || wasStreamedRef.current ? content : content.slice(0, visibleLen))}
      {isStreaming && (
        <span
          aria-label="streaming"
          className="inline-block w-1.5 h-3.5 bg-blue-400 animate-pulse ml-1 align-middle rounded-xs"
        />
      )}
    </>
  );
};

export interface ContentBlock {
  type: 'code' | 'text';
  language?: string;
  content: string;
}

export function parseMarkdownBlocks(raw: string): ContentBlock[] {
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

export const CodeBlockRenderer: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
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

export const TextRenderer: React.FC<{ text: string }> = ({ text }) => {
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
