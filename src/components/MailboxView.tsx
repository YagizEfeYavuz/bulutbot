import React, { useState } from 'react';
import { Bot, MailMessage, ThemeMode } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { useTranslation } from '../i18n/I18nContext';
import {
  Inbox,
  Send,
  PenSquare,
  Search,
  CheckCircle,
  Clock,
  ArrowLeft,
  Trash2,
  Reply,
  Sparkles,
  Paperclip
} from 'lucide-react';

interface MailboxViewProps {
  bots: Bot[];
  userName: string;
  mailMessages: MailMessage[];
  themeMode: ThemeMode;
  onSendMail: (data: { recipientId: string; subject: string; body: string }) => Promise<void>;
  onReplyMail?: (mailId: string, replyContent: string) => Promise<void>;
  onDeleteMail?: (mailId: string) => void;
  onClose?: () => void;
}

export const MailboxView: React.FC<MailboxViewProps> = ({
  bots,
  userName,
  mailMessages,
  themeMode,
  onSendMail,
  onReplyMail,
  onDeleteMail,
  onClose
}) => {
  const { t, language } = useTranslation();
  const [activeFolder, setActiveFolder] = useState<'inbox' | 'sent'>('inbox');
  const [selectedMailId, setSelectedMailId] = useState<string | null>(() => {
    return mailMessages.length > 0 ? mailMessages[0].id : null;
  });
  const [isComposing, setIsComposing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Compose formu durumları
  const [recipientBotId, setRecipientBotId] = useState<string>(() => bots[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Yanıt verme formu
  const [quickReplyText, setQuickReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  const isLight = themeMode === 'light';

  // Filtrelenen mailler
  const filteredMails = mailMessages.filter((m) => {
    const isSent = m.senderId === 'user';
    const folderMatch = activeFolder === 'sent' ? isSent : !isSent;
    const searchMatch =
      m.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.body.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.senderName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.recipientName.toLowerCase().includes(searchQuery.toLowerCase());
    return folderMatch && searchMatch;
  });

  const selectedMail = mailMessages.find((m) => m.id === selectedMailId);
  const unreadCount = mailMessages.filter((m) => m.senderId !== 'user' && m.status === 'unread').length;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientBotId || !subject.trim() || !body.trim()) return;

    setIsSending(true);
    try {
      await onSendMail({
        recipientId: recipientBotId,
        subject: subject.trim(),
        body: body.trim()
      });
      setIsComposing(false);
      setSubject('');
      setBody('');
      setActiveFolder('sent');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedMail || !quickReplyText.trim() || !onReplyMail) return;
    setIsReplying(true);
    try {
      await onReplyMail(selectedMail.id, quickReplyText.trim());
      setQuickReplyText('');
    } finally {
      setIsReplying(false);
    }
  };

  return (
    <div
      className={`flex h-full w-full select-none ${
        isLight ? 'bg-white text-neutral-900' : 'bg-[#0b0c10] text-neutral-100'
      }`}
    >
      {/* 1. Sol Sütun: Klasörler & Yeni İleti Butonu */}
      <div
        className={`w-60 border-r flex flex-col p-4 shrink-0 ${
          isLight ? 'border-neutral-200 bg-neutral-50/70' : 'border-white/[0.06] bg-[#08090d]'
        }`}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Inbox className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider">{t('mail.title')}</h2>
              <p className="text-[10px] text-neutral-400">BulutBot</p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-lg text-neutral-400"
              title={t('mail.close')}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Yeni İleti Yaz Butonu */}
        <button
          onClick={() => {
            setIsComposing(true);
            setSelectedMailId(null);
          }}
          className="w-full mb-4 flex items-center justify-center gap-2 py-2.5 px-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/25 active:scale-95 transition-all cursor-pointer"
        >
          <PenSquare className="w-4 h-4" />
          <span>{t('mail.newMail')}</span>
        </button>

        {/* Klasörler */}
        <div className="space-y-1">
          <button
            onClick={() => {
              setActiveFolder('inbox');
              setIsComposing(false);
            }}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeFolder === 'inbox' && !isComposing
                ? isLight
                  ? 'bg-neutral-200/80 text-neutral-900 font-semibold'
                  : 'bg-white/10 text-white font-semibold'
                : 'text-neutral-400 hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Inbox className="w-4 h-4" />
              <span>{t('mail.inbox')}</span>
            </div>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-blue-500 text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveFolder('sent');
              setIsComposing(false);
            }}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeFolder === 'sent' && !isComposing
                ? isLight
                  ? 'bg-neutral-200/80 text-neutral-900 font-semibold'
                  : 'bg-white/10 text-white font-semibold'
                : 'text-neutral-400 hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Send className="w-4 h-4" />
              <span>{t('mail.sent')}</span>
            </div>
          </button>
        </div>

        {/* Bot Rehberi Bilgisi */}
        <div className="mt-auto pt-4 border-t border-white/[0.06] text-[11px] text-neutral-500">
          <p className="flex items-center gap-1.5 mb-1 text-neutral-400 font-semibold">
            <Sparkles className="w-3 h-3 text-purple-400" /> {t('sidebar.botsCount', { count: bots.length })}
          </p>
        </div>
      </div>

      {/* 2. Orta Sütun: Mesaj Listesi */}
      <div
        className={`w-80 border-r flex flex-col shrink-0 ${
          isLight ? 'border-neutral-200 bg-white' : 'border-white/[0.06] bg-[#0c0d12]'
        }`}
      >
        {/* Arama Barı */}
        <div className="p-3 border-b border-white/[0.06]">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
              isLight
                ? 'bg-neutral-100 border-neutral-200 text-neutral-800'
                : 'bg-white/[0.04] border-white/[0.06] text-neutral-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('mail.searchPlaceholder')}
              className="w-full bg-transparent outline-none placeholder-neutral-500 text-xs"
            />
          </div>
        </div>

        {/* Mesaj Kartları */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
          {filteredMails.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              {t('mail.emptyFolder')}
            </div>
          ) : (
            filteredMails.map((m) => {
              const isSelected = selectedMailId === m.id && !isComposing;
              const dateStr = new Date(m.timestamp).toLocaleTimeString(language === 'tr' ? 'tr-TR' : 'en-US', {
                hour: '2-digit',
                minute: '2-digit'
              });

              return (
                <div
                  key={m.id}
                  onClick={() => {
                    setSelectedMailId(m.id);
                    setIsComposing(false);
                    m.status = 'read';
                  }}
                  className={`p-3.5 cursor-pointer transition-all ${
                    isSelected
                      ? isLight
                        ? 'bg-blue-50 border-l-4 border-l-blue-600'
                        : 'bg-white/[0.08] border-l-4 border-l-blue-500'
                      : isLight
                      ? 'hover:bg-neutral-100/70 border-l-4 border-l-transparent'
                      : 'hover:bg-white/[0.03] border-l-4 border-l-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <AvatarRenderer
                        shape={m.senderAvatar.shape}
                        color={m.senderAvatar.color}
                        expression={m.senderAvatar.expression}
                        size="xs"
                        animate={false}
                      />
                      <span
                        className={`text-xs truncate font-semibold ${
                          m.status === 'unread' ? 'text-blue-400' : 'text-neutral-300'
                        }`}
                      >
                        {m.senderName}
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-500 shrink-0">{dateStr}</span>
                  </div>

                  <h4 className="text-xs font-semibold text-neutral-200 truncate mb-1">
                    {m.subject}
                  </h4>
                  <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                    {m.body}
                  </p>

                  {m.replyContent && (
                    <div className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium">
                      <CheckCircle className="w-3 h-3" />
                      <span>{t('mail.botReply')}</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Sağ Sütun: Okuma Alanı veya Yeni İleti Yazma Formu */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {isComposing ? (
          /* Yeni İleti Yazma Formu */
          <form onSubmit={handleSend} className="flex-1 flex flex-col p-6 overflow-y-auto">
            <div className="border-b pb-4 mb-4 flex items-center justify-between border-white/[0.06]">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <PenSquare className="w-4 h-4 text-blue-500" />
                <span>{t('mail.newMail')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                className="text-xs text-neutral-400 hover:text-white"
              >
                {t('common.cancel')}
              </button>
            </div>

            {/* Kime Seçimi */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                {t('mail.to')}
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {bots.map((b) => {
                  const isChecked = recipientBotId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setRecipientBotId(b.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                        isChecked
                          ? 'border-blue-500 bg-blue-500/10 text-white font-semibold'
                          : 'border-white/[0.06] bg-white/[0.02] text-neutral-400 hover:bg-white/[0.05]'
                      }`}
                    >
                      <AvatarRenderer
                        shape={b.avatarShape}
                        color={b.avatarColor}
                        expression={b.avatarExpression}
                        size="xs"
                        animate={false}
                      />
                      <div className="min-w-0">
                        <div className="text-xs truncate">{b.name}</div>
                        <div className="text-[10px] text-neutral-500 truncate">{b.role}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Konu */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1">
                {t('mail.subject')}
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t('mail.subject')}
                className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none ${
                  isLight
                    ? 'bg-neutral-50 border-neutral-300 text-neutral-900 focus:border-blue-500'
                    : 'bg-[#14151c] border-white/10 text-white focus:border-blue-500'
                }`}
              />
            </div>

            {/* Mesaj Gövdesi */}
            <div className="flex-1 flex flex-col mb-4">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1">
                {t('mail.bodyPlaceholder')}
              </label>
              <textarea
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t('mail.bodyPlaceholder')}
                className={`flex-1 min-h-[180px] rounded-xl p-3.5 text-xs border outline-none resize-none leading-relaxed font-sans ${
                  isLight
                    ? 'bg-neutral-50 border-neutral-300 text-neutral-900 focus:border-blue-500'
                    : 'bg-[#14151c] border-white/10 text-white focus:border-blue-500'
                }`}
              />
            </div>

            {/* Gönder Butonu */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
              <button
                type="submit"
                disabled={isSending || !subject.trim() || !body.trim()}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? t('mail.sending') : t('mail.send')}</span>
              </button>
            </div>
          </form>
        ) : selectedMail ? (
          /* Seçili İletiyi Okuma Alanı */
          <div className="flex-1 flex flex-col p-6 overflow-y-auto">
            {/* Üst Bilgi */}
            <div className="border-b pb-4 mb-4 border-white/[0.06] flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-neutral-100 mb-2">
                  {selectedMail.subject}
                </h2>
                <div className="flex items-center gap-3">
                  <AvatarRenderer
                    shape={selectedMail.senderAvatar.shape}
                    color={selectedMail.senderAvatar.color}
                    expression={selectedMail.senderAvatar.expression}
                    size="sm"
                  />
                  <div>
                    <div className="text-xs font-semibold text-neutral-200">
                      {selectedMail.senderName}
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      {t('common.user')}: {selectedMail.recipientName} •{' '}
                      {new Date(selectedMail.timestamp).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}
                    </div>
                  </div>
                </div>
              </div>

              {onDeleteMail && (
                <button
                  onClick={() => {
                    if (window.confirm(t('mail.deleteConfirm'))) {
                      onDeleteMail(selectedMail.id);
                    }
                  }}
                  className="p-2 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                  title={t('mail.deleteMail')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* İleti Metni */}
            <div
              className={`p-4 rounded-2xl border leading-relaxed text-xs whitespace-pre-wrap mb-6 ${
                isLight
                  ? 'bg-neutral-50 border-neutral-200 text-neutral-800'
                  : 'bg-white/[0.02] border-white/[0.06] text-neutral-200'
              }`}
            >
              {selectedMail.body}
            </div>

            {/* Bot Yanıtı (Eğer varsa) */}
            {selectedMail.replyContent && (
              <div className="mb-6 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <Reply className="w-4 h-4" />
                  <span>{t('mail.botReply')}</span>
                </div>
                <div
                  className={`p-4 rounded-2xl border leading-relaxed text-xs whitespace-pre-wrap ${
                    isLight
                      ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                      : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  {selectedMail.replyContent}
                </div>
              </div>
            )}

            {/* Hızlı Yanıt Kutusu */}
            <div className="mt-auto pt-4 border-t border-white/[0.06]">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickReplyText}
                  onChange={(e) => setQuickReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendReply();
                  }}
                  placeholder={t('mail.replyPlaceholder')}
                  className={`flex-1 rounded-xl px-3.5 py-2 text-xs border outline-none ${
                    isLight
                      ? 'bg-neutral-50 border-neutral-300 text-neutral-900 focus:border-blue-500'
                      : 'bg-[#14151c] border-white/10 text-white focus:border-blue-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleSendReply}
                  disabled={isReplying || !quickReplyText.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isReplying ? t('mail.replying') : t('mail.reply')}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-neutral-500">
            <Inbox className="w-12 h-12 stroke-[1.2] mb-3 opacity-40" />
            <h4 className="text-xs font-semibold mb-1">{t('mail.selectMail')}</h4>
            <p className="text-[11px]">{t('mail.emptyFolder')}</p>
          </div>
        )}
      </div>
    </div>
  );
};
