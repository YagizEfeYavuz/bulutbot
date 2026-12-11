import React, { useState } from 'react';
import { AlertTriangle, Check, ChevronRight, Copy, RefreshCw, RotateCcw, Terminal, X } from 'lucide-react';
import { ToolCall } from '../../types';
import { useTranslation } from '../../i18n/I18nContext';

interface ToolCallListProps {
  messageId: string;
  toolCalls?: ToolCall[];
  isLight: boolean;
  onResolveTool: (messageId: string, toolId: string, approved: boolean) => void;
  onNotify: (message: string) => void;
}

/** Bir bot mesajına bağlı araç/terminal yürütme kartları (onay, çalışıyor, çıktı çekmecesi). */
export const ToolCallList: React.FC<ToolCallListProps> = ({ messageId, toolCalls, isLight, onResolveTool, onNotify }) => {
  const { t } = useTranslation();
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const toggleExpand = (toolId: string) => setExpandedTools((prev) => ({ ...prev, [toolId]: !prev[toolId] }));

  return (
    <>
      {toolCalls && toolCalls.length > 0 && (
        <div className="mt-2.5 space-y-2 w-full">
          {toolCalls.map((tool) => {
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
                      onClick={() => toggleExpand(tool.id)}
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
                          onClick={() => onResolveTool(messageId, tool.id, true)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-sans font-medium flex items-center gap-1 shadow-sm cursor-pointer transition-colors"
                        >
                          <Check className="w-3 h-3" />
                          <span>{t('chat.toolConfirm')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveTool(messageId, tool.id, false)}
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
                          onClick={() => toggleExpand(tool.id)}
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
                          onClick={() => onResolveTool(messageId, tool.id, true)}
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
                          onClick={() => onResolveTool(messageId, tool.id, true)}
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
                          onNotify(t('chat.outputCopied'));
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
    </>
  );
};
