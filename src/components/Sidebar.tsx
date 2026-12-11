import React, { useState } from 'react';
import { Bot, Conversation, ThemeMode } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { useTranslation } from '../i18n/I18nContext';
import {
  Bot as BotIcon,
  Search,
  Plus,
  Inbox,
  Clock,
  Settings,
  Users,
  MoreHorizontal,
  Sun,
  Moon,
  X,
  MessageSquare,
  Trash2
} from 'lucide-react';

interface SidebarProps {
  userName?: string;
  bots: Bot[];
  conversations: Conversation[];
  activeConversationId: string;
  unreadMailCount?: number;
  activeTasksCount?: number;
  isMailboxActive?: boolean;
  themeMode?: ThemeMode;
  onSelectConversation: (id: string) => void;
  onOpenMailbox: () => void;
  onOpenTasksModal?: () => void;
  onToggleTheme: () => void;
  onOpenNewBotModal: () => void;
  onOpenNewGroupModal: () => void;
  onEditGroup?: (conversation: Conversation) => void;
  onDeleteGroup?: (conversation: Conversation) => void;
  onOpenSettingsModal: () => void;
  onEditBot: (bot: Bot) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  userName = 'Kullanıcı',
  bots,
  conversations,
  activeConversationId,
  unreadMailCount = 0,
  activeTasksCount = 0,
  isMailboxActive = false,
  themeMode = 'dark',
  onSelectConversation,
  onOpenMailbox,
  onOpenTasksModal,
  onToggleTheme,
  onOpenNewBotModal,
  onOpenNewGroupModal,
  onEditGroup,
  onDeleteGroup,
  onOpenSettingsModal,
  onEditBot
}) => {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'bots' | 'groups'>('all');

  const isLight = themeMode === 'light';
  const groupConvs = conversations.filter((c) => c.isGroup);
  const filteredGroups = groupConvs.filter((g) =>
    g.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Arama filtrelemesi
  const filteredBots = bots.filter(
    (b) =>
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <aside
      className={`w-64 border-r flex flex-col h-full select-none shrink-0 transition-colors ${
        isLight
          ? 'bg-[#f8fafc] border-neutral-200 text-neutral-800'
          : 'bg-[#0a0a0d] border-white/[0.06] text-neutral-300'
      }`}
    >
      {/* BulutBot Logo & Başlık Çubuğu */}
      <div className={`px-4 pt-3.5 pb-2 flex items-center justify-between border-b ${isLight ? 'border-neutral-200/60' : 'border-white/[0.04]'}`}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/30">
            <BotIcon className="w-3.5 h-3.5" />
          </div>
          <span className={`text-xs font-black tracking-tight ${isLight ? 'text-neutral-900' : 'text-white'}`}>
            BULUT<span className="text-blue-500">BOT</span>
          </span>
        </div>
        <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${isLight ? 'bg-neutral-200 text-neutral-600' : 'bg-white/[0.06] text-neutral-400'}`}>
          v1.2
        </span>
      </div>

      {/* Üst Araç Çubuğu: Arama, Tema ve + */}
      <div className="p-3.5 pb-2 flex items-center justify-between">
        <button
          onClick={() => {
            setIsSearchOpen(!isSearchOpen);
            if (isSearchOpen) setSearchQuery('');
          }}
          className={`p-2 rounded-xl transition-colors cursor-pointer ${
            isSearchOpen
              ? 'bg-blue-600 text-white shadow-sm'
              : isLight
              ? 'bg-neutral-200/70 hover:bg-neutral-200 text-neutral-700'
              : 'bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white'
          }`}
          title={t('sidebar.searchBot')}
        >
          <Search className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleTheme}
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isLight
                ? 'bg-neutral-200/70 hover:bg-neutral-200 text-neutral-700'
                : 'bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white'
            }`}
            title={isLight ? t('sidebar.themeToggleDark') : t('sidebar.themeToggleLight')}
          >
            {isLight ? <Moon className="w-4 h-4 text-neutral-700" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>

          <button
            onClick={onOpenNewBotModal}
            className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-md shadow-blue-600/20 flex items-center gap-1 text-xs cursor-pointer"
            title={t('sidebar.newBot')}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Arama Girişi (Açıksa) */}
      {isSearchOpen && (
        <div className="px-3.5 pb-2">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
              isLight
                ? 'bg-white border-neutral-200 text-neutral-900'
                : 'bg-white/[0.04] border-white/[0.08] text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('sidebar.searchPlaceholder')}
              className="w-full bg-transparent outline-none placeholder-neutral-500 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Gelen Kutusu (Posta Kutusu) */}
      <div className="px-3.5 py-1">
        <button
          onClick={onOpenMailbox}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all cursor-pointer ${
            isMailboxActive
              ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
              : isLight
              ? 'hover:bg-neutral-200/60 text-neutral-700'
              : 'hover:bg-white/[0.04] text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs font-medium">
            <Inbox className="w-4 h-4" />
            <span>{t('sidebar.mailbox')}</span>
          </div>
          {unreadMailCount > 0 && (
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full ${
                isMailboxActive ? 'bg-white text-blue-600' : 'bg-blue-600 text-white'
              }`}
            >
              {unreadMailCount}
            </span>
          )}
        </button>
      </div>

      {/* Otonom Görevler */}
      <div className="px-3.5 py-1">
        <button
          onClick={onOpenTasksModal}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all cursor-pointer ${
            isLight
              ? 'hover:bg-neutral-200/60 text-neutral-700'
              : 'hover:bg-white/[0.04] text-neutral-400 hover:text-neutral-200'
          }`}
          title={t('sidebar.tasks')}
        >
          <div className="flex items-center gap-2.5 text-xs font-medium">
            <Clock className="w-4 h-4 text-emerald-400" />
            <span>{t('sidebar.tasks')}</span>
          </div>
          {activeTasksCount > 0 && (
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full ${
                isLight ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {activeTasksCount}
            </span>
          )}
        </button>
      </div>

      {/* Kategori Geçişi: Tümü / AI'lar / Gruplar */}
      <div className="px-3.5 pt-1.5 pb-1">
        <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border ${isLight ? 'bg-neutral-200/60 border-neutral-200' : 'bg-white/[0.03] border-white/[0.06]'}`}>
          {([
            { id: 'all', label: 'Tümü' },
            { id: 'bots', label: `AI'lar (${filteredBots.length})` },
            { id: 'groups', label: `Gruplar (${filteredGroups.length})` }
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`py-1 px-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer truncate ${
                categoryFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                  ? 'text-neutral-600 hover:text-neutral-900'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bot Listesi & Gruplar */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
        {/* Botlar Başlığı ve Listesi */}
        {categoryFilter !== 'groups' && (
        <div className="px-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-2 px-1">
            <span>{t('sidebar.botsCount', { count: filteredBots.length })}</span>
            <button
              onClick={onOpenNewBotModal}
              className="text-neutral-400 hover:text-blue-500 p-0.5 cursor-pointer"
              title={t('sidebar.newBot')}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {filteredBots.length === 0 ? (
            <div className="p-4 rounded-2xl border text-center border-dashed border-white/10 my-2">
              <p className="text-[11px] text-neutral-400">
                {searchQuery ? t('sidebar.noBotsFound') : t('sidebar.noBotsYet')}
              </p>
              {!searchQuery && (
                <button
                  type="button"
                  onClick={onOpenNewBotModal}
                  className="mt-2 text-xs text-blue-500 font-semibold hover:underline"
                >
                  {t('sidebar.createFirstBot')}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredBots.map((bot) => {
                const dm = conversations.find(
                  (c) => !c.isGroup && c.participantBotIds.includes(bot.id)
                );
                const isSelected = activeConversationId === dm?.id && !isMailboxActive;

                return (
                  <div
                    key={bot.id}
                    onClick={() => dm && onSelectConversation(dm.id)}
                    className={`group relative flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-all ${
                      isSelected
                        ? isLight
                          ? 'bg-white text-neutral-900 font-semibold shadow-sm border border-neutral-200/80 ring-1 ring-blue-500/20'
                          : 'bg-white/[0.09] text-white border border-white/[0.08] shadow-sm'
                        : isLight
                        ? 'hover:bg-neutral-200/50 text-neutral-700'
                        : 'hover:bg-white/[0.03] text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    <AvatarRenderer
                      shape={bot.avatarShape}
                      color={bot.avatarColor}
                      expression={bot.avatarExpression}
                      size="sm"
                      animate={false}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <h4
                          className={`text-xs font-semibold truncate ${
                            isLight ? 'text-neutral-900' : 'text-neutral-200'
                          }`}
                        >
                          {bot.name}
                        </h4>
                      </div>
                      <p className="text-[10px] text-neutral-400 truncate mt-0.5">{bot.role}</p>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditBot(bot);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-black/20 dark:hover:bg-white/10 rounded-lg text-neutral-400 hover:text-white transition-opacity"
                      title={t('sidebar.editBot')}
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

        {/* Grup Sohbetleri (Tümü modunda altta kalır, Gruplar sekmesinde üstte görünür) */}
        {categoryFilter !== 'bots' && (
        <div className={`px-1.5 ${categoryFilter === 'all' ? 'pt-2 border-t border-white/[0.04]' : ''}`}>
          <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-2 px-1">
            <span>{t('sidebar.groupChatsCount', { count: filteredGroups.length })}</span>
            <button
              onClick={onOpenNewGroupModal}
              className="text-neutral-400 hover:text-blue-500 p-0.5 cursor-pointer"
              title={t('sidebar.newGroup')}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {filteredGroups.length === 0 ? (
            <div className={`p-3 rounded-2xl border text-center border-dashed my-1 ${isLight ? 'border-neutral-300' : 'border-white/10'}`}>
              <p className="text-[10px] text-neutral-400">
                {t('sidebar.noGroupsYet')}
              </p>
              <button
                type="button"
                onClick={onOpenNewGroupModal}
                className="mt-1.5 text-[11px] text-purple-400 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {t('sidebar.newGroup')}
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredGroups.map((g) => {
                const isSelected = activeConversationId === g.id && !isMailboxActive;
                return (
                  <div
                    key={g.id}
                    onClick={() => onSelectConversation(g.id)}
                    className={`group relative w-full text-left p-2.5 rounded-2xl flex items-center gap-2.5 transition-all text-xs cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white font-medium shadow-sm'
                        : isLight
                        ? 'text-neutral-700 hover:bg-neutral-200/60'
                        : 'text-neutral-400 hover:bg-white/[0.03] hover:text-neutral-200'
                    }`}
                  >
                    <Users className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-purple-400'}`} />
                    <div className="min-w-0 flex-1">
                      <span className="truncate block">{g.title}</span>
                      <span className={`text-[10px] block truncate ${isSelected ? 'text-blue-100/80' : 'text-neutral-500'}`}>
                        {g.participantBotIds.length} AI
                      </span>
                    </div>
                    {(onEditGroup || onDeleteGroup) && (
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity shrink-0">
                        {onEditGroup && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditGroup(g);
                            }}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              isSelected
                                ? 'hover:bg-white/20 text-white'
                                : 'hover:bg-black/20 dark:hover:bg-white/10 text-neutral-400 hover:text-white'
                            }`}
                            title={t('group.editGroup')}
                            aria-label={t('group.editGroup')}
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteGroup && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteGroup(g);
                            }}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              isSelected
                                ? 'hover:bg-red-500/40 text-white'
                                : 'hover:bg-red-500/15 text-neutral-400 hover:text-red-400'
                            }`}
                            title={t('group.deleteGroup')}
                            aria-label={t('group.deleteGroup')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Alt Profil & Ayarlar */}
      <div
        className={`p-3.5 border-t flex items-center justify-between ${
          isLight ? 'border-neutral-200 bg-neutral-100/60' : 'border-white/[0.06] bg-[#070709]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold font-mono ${
              isLight
                ? 'bg-neutral-200 border-neutral-300 text-neutral-800'
                : 'bg-neutral-800 border-white/[0.1] text-neutral-200'
            }`}
          >
            {(userName || 'K').slice(0, 2).toUpperCase()}
          </div>
          <span
            className={`text-xs font-medium truncate max-w-[120px] ${
              isLight ? 'text-neutral-800' : 'text-neutral-300'
            }`}
          >
            {userName}
          </span>
        </div>

        <button
          onClick={onOpenSettingsModal}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            isLight
              ? 'hover:bg-neutral-200 text-neutral-600'
              : 'hover:bg-white/[0.06] text-neutral-400 hover:text-white'
          }`}
          title={t('sidebar.settings')}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
