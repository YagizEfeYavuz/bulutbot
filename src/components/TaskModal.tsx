import React, { useState } from 'react';
import { Bot, ScheduledTask, ThemeMode } from '../types';
import { useTranslation } from '../i18n/I18nContext';
import { AvatarRenderer } from './AvatarRenderer';
import {
  X,
  Plus,
  Trash2,
  Play,
  Pause,
  Clock,
  Mail,
  MessageSquare,
  Sparkles,
  Check,
  AlertCircle
} from 'lucide-react';

export interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  bots: Bot[];
  tasks: ScheduledTask[];
  onAddTask: (task: Omit<ScheduledTask, 'id' | 'nextRun' | 'enabled'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onRunNow: (id: string) => void;
  themeMode?: ThemeMode;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  bots,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onRunNow,
  themeMode = 'dark'
}) => {
  const { t } = useTranslation();
  const isLight = themeMode === 'light';

  // Yeni görev formu
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [botId, setBotId] = useState(bots[0]?.id || '');
  const [prompt, setPrompt] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [notifyVia, setNotifyVia] = useState<'mailbox' | 'chat'>('mailbox');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim() || !botId) return;

    onAddTask({
      botId,
      title: title.trim(),
      prompt: prompt.trim(),
      intervalMinutes: Number(intervalMinutes),
      notifyVia
    });

    setTitle('');
    setPrompt('');
    setIsAdding(false);
    showToast(t('tasks.taskCreated'));
  };

  const formatInterval = (mins: number) => {
    if (mins === 0) return t('tasks.intervalOnce');
    if (mins === 15) return t('tasks.interval15m');
    if (mins === 30) return t('tasks.interval30m');
    if (mins === 60) return t('tasks.interval1h');
    if (mins === 360) return t('tasks.interval6h');
    if (mins === 1440) return t('tasks.interval24h');
    return `${mins} dk`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none">
      <div
        className={`w-full max-w-2xl max-h-[88vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden transition-colors ${
          isLight
            ? 'bg-white border-neutral-200 text-neutral-900'
            : 'bg-[#0c0c11] border-white/[0.08] text-neutral-100'
        }`}
      >
        {/* Üst Başlık */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isLight ? 'border-neutral-200' : 'border-white/[0.06]'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-500">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight">{t('tasks.title')}</h2>
              <p className="text-[11px] text-neutral-400">{t('tasks.subtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isAdding && (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('tasks.newTask')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                isLight ? 'hover:bg-neutral-100 border-neutral-200' : 'hover:bg-white/[0.08] border-white/[0.06]'
              }`}
            >
              <X className="w-4 h-4 text-neutral-400" />
            </button>
          </div>
        </div>

        {/* Gövde / İçerik */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Yeni Görev Ekleme Formu */}
          {isAdding && (
            <form
              onSubmit={handleCreate}
              className={`p-4 rounded-2xl border space-y-3.5 transition-all ${
                isLight ? 'bg-neutral-50 border-neutral-200' : 'bg-white/[0.03] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('tasks.newTask')}
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.taskTitle')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('tasks.taskTitlePlaceholder')}
                  required
                  className={`w-full px-3 py-2 text-xs rounded-xl border outline-none font-medium ${
                    isLight
                      ? 'bg-white border-neutral-300 text-neutral-900 focus:border-blue-500'
                      : 'bg-[#14141a] border-white/[0.1] text-white focus:border-blue-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                    {t('tasks.assignBot')}
                  </label>
                  <select
                    value={botId}
                    onChange={(e) => setBotId(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-xl border outline-none font-medium cursor-pointer ${
                      isLight
                        ? 'bg-white border-neutral-300 text-neutral-900'
                        : 'bg-[#14141a] border-white/[0.1] text-white'
                    }`}
                  >
                    {bots.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                    {t('tasks.interval')}
                  </label>
                  <select
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                    className={`w-full px-3 py-2 text-xs rounded-xl border outline-none font-medium cursor-pointer ${
                      isLight
                        ? 'bg-white border-neutral-300 text-neutral-900'
                        : 'bg-[#14141a] border-white/[0.1] text-white'
                    }`}
                  >
                    <option value={0}>{t('tasks.intervalOnce')}</option>
                    <option value={15}>{t('tasks.interval15m')}</option>
                    <option value={30}>{t('tasks.interval30m')}</option>
                    <option value={60}>{t('tasks.interval1h')}</option>
                    <option value={360}>{t('tasks.interval6h')}</option>
                    <option value={1440}>{t('tasks.interval24h')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                  {t('tasks.prompt')}
                </label>
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={t('tasks.promptPlaceholder')}
                  required
                  className={`w-full px-3 py-2 text-xs rounded-xl border outline-none resize-none font-medium ${
                    isLight
                      ? 'bg-white border-neutral-300 text-neutral-900 focus:border-blue-500'
                      : 'bg-[#14141a] border-white/[0.1] text-white focus:border-blue-500'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                  {t('tasks.notifyVia')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNotifyVia('mailbox')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      notifyVia === 'mailbox'
                        ? 'bg-blue-600/15 border-blue-500 text-blue-400'
                        : isLight
                        ? 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                        : 'bg-white/[0.02] border-white/[0.06] text-neutral-400 hover:bg-white/[0.05]'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{t('tasks.notifyMailbox')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNotifyVia('chat')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      notifyVia === 'chat'
                        ? 'bg-blue-600/15 border-blue-500 text-blue-400'
                        : isLight
                        ? 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                        : 'bg-white/[0.02] border-white/[0.06] text-neutral-400 hover:bg-white/[0.05]'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{t('tasks.notifyChat')}</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25 cursor-pointer transition-all"
                >
                  {t('tasks.createButton')}
                </button>
              </div>
            </form>
          )}

          {/* Mevcut Görevler Listesi */}
          {tasks.length === 0 && !isAdding ? (
            <div className="py-16 text-center flex flex-col items-center justify-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center text-neutral-500">
                <Clock className="w-6 h-6" />
              </div>
              <p className="text-xs text-neutral-400 max-w-sm">{t('tasks.noTasks')}</p>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="text-xs font-bold text-blue-500 hover:underline cursor-pointer"
              >
                + {t('tasks.newTask')}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((task) => {
                const bot = bots.find((b) => b.id === task.botId) || bots[0];
                return (
                  <div
                    key={task.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-4 transition-all ${
                      isLight
                        ? 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200'
                        : 'bg-white/[0.02] hover:bg-white/[0.04] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {bot && (
                        <AvatarRenderer
                          shape={bot.avatarShape}
                          color={bot.avatarColor}
                          expression={bot.avatarExpression}
                          size="sm"
                          animate={false}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold truncate">{task.title}</span>
                          <span className={`w-2 h-2 rounded-full ${task.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-500'}`} />
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-400">
                          <span className="font-medium text-neutral-300">{bot?.name}</span>
                          <span>•</span>
                          <span className="font-mono text-[10px]">{formatInterval(task.intervalMinutes)}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-[10px]">
                            {task.notifyVia === 'mailbox' ? <Mail className="w-3 h-3 text-blue-400" /> : <MessageSquare className="w-3 h-3 text-purple-400" />}
                            {task.notifyVia === 'mailbox' ? 'Posta' : 'Sohbet'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onRunNow(task.id);
                          showToast(t('tasks.taskTriggered', { title: task.title }));
                        }}
                        title={t('tasks.runNow')}
                        className={`p-2 rounded-xl border text-neutral-400 hover:text-white transition-colors cursor-pointer ${
                          isLight ? 'hover:bg-neutral-200 border-neutral-200' : 'hover:bg-white/[0.08] border-white/[0.06]'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 text-blue-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        title={task.enabled ? t('tasks.paused') : t('tasks.active')}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                          task.enabled
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                            : isLight
                            ? 'text-neutral-400 hover:bg-neutral-200 border-neutral-200'
                            : 'text-neutral-500 hover:bg-white/[0.08] border-white/[0.06]'
                        }`}
                      >
                        {task.enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTask(task.id);
                          showToast(t('tasks.taskDeleted'));
                        }}
                        title={t('common.delete')}
                        className={`p-2 rounded-xl border text-neutral-400 hover:text-red-400 transition-colors cursor-pointer ${
                          isLight ? 'hover:bg-neutral-200 border-neutral-200' : 'hover:bg-white/[0.08] border-white/[0.06]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Toast Bildirimi */}
        {toastMsg && (
          <div className="absolute bottom-6 right-6 px-4 py-2 rounded-xl bg-neutral-900 border border-white/20 text-white text-xs shadow-2xl flex items-center gap-2 backdrop-blur-md">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
