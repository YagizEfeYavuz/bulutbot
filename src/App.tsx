import React, { useState } from 'react';
import { useBulutStore } from './store/useBulutStore';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { BotModal } from './components/BotModal';
import { CharacterCreator } from './components/CharacterCreator';
import { MailboxView } from './components/MailboxView';
import { SettingsModal } from './components/SettingsModal';
import { UpdateBanner } from './components/UpdateBanner';
import { OnboardingModal } from './components/OnboardingModal';
import { TaskModal } from './components/TaskModal';
import { AvatarRenderer } from './components/AvatarRenderer';
import { Bot, Conversation } from './types';
import { Users, X, Check, Crown, Trash2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider, useTranslation } from './i18n/I18nContext';

const AppContent: React.FC = () => {
  const { t } = useTranslation();
  const {
    userName,
    setUserName,
    themeMode,
    toggleTheme,
    systemAccessMode,
    setSystemAccessMode,
    hasOnboarded,
    bots,
    apiKeys,
    conversations,
    activeConversationId,
    activeConversation,
    messages,
    mailMessages,
    sendMail,
    replyMail,
    deleteMail,
    isLoading,
    activeRespondingBotName,
    completeOnboarding,
    setActiveConversationId,
    addBot,
    updateBot,
    deleteBot,
    addApiKey,
    deleteApiKey,
    createGroupChat,
    updateGroupChat,
    deleteConversation,
    updateConversationManager,
    updateConversationWorkspace,
    sendMessage,
    stopGeneration,
    clearMessages,
    resolveToolCall,
    scheduledTasks,
    addScheduledTask,
    toggleScheduledTask,
    deleteScheduledTask,
    runScheduledTaskNow
  } = useBulutStore();

  const [isBotModalOpen, setIsBotModalOpen] = useState(false);
  const [botToEdit, setBotToEdit] = useState<Bot | null>(null);
  const [isCharacterCreatorOpen, setIsCharacterCreatorOpen] = useState(false);
  const [isMailboxOpen, setIsMailboxOpen] = useState(false);
  const [isTasksModalOpen, setIsTasksModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  // Grup modalı
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedGroupBotIds, setSelectedGroupBotIds] = useState<string[]>([]);
  const [selectedManagerBotId, setSelectedManagerBotId] = useState<string>('');

  const isLight = themeMode === 'light';
  const unreadMailCount = mailMessages.filter((m) => m.senderId !== 'user' && m.status === 'unread').length;
  const activeTasksCount = scheduledTasks.filter((t) => t.enabled).length;

  // API Anahtarı girilmeden uygulama açılamaz kontrolü
  const hasValidApiKey = apiKeys.length > 0 && apiKeys.some((k) => k.key && k.key.trim().length > 0);
  const isGateBlocked = !hasOnboarded || !hasValidApiKey;

  const handleOpenEditBot = (bot: Bot) => {
    setBotToEdit(bot);
    setIsBotModalOpen(true);
  };

  const handleOpenNewBot = () => {
    setBotToEdit(null);
    setIsCharacterCreatorOpen(true);
  };

  const handleSaveBot = (botData: Omit<Bot, 'id'>, id?: string) => {
    if (id) {
      updateBot(id, botData);
    } else {
      addBot(botData);
    }
  };

  const handleOpenEditGroup = (groupConv: Conversation) => {
    setEditingGroupId(groupConv.id);
    setGroupTitle(groupConv.title);
    const validIds = groupConv.participantBotIds.filter((id) => bots.some((b) => b.id === id));
    setSelectedGroupBotIds(validIds.length > 0 ? validIds : bots.map((b) => b.id));
    setSelectedManagerBotId(groupConv.managerBotId || '');
    setIsGroupModalOpen(true);
  };

  const handleDeleteGroup = (groupConv: Conversation) => {
    if (window.confirm(t('group.deleteGroupConfirm', { title: groupConv.title }))) {
      deleteConversation(groupConv.id);
      if (editingGroupId === groupConv.id) {
        setIsGroupModalOpen(false);
        setEditingGroupId(null);
      }
    }
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || selectedGroupBotIds.length === 0) return;
    const validManagerId =
      selectedManagerBotId && selectedGroupBotIds.includes(selectedManagerBotId)
        ? selectedManagerBotId
        : undefined;
    if (editingGroupId) {
      updateGroupChat(editingGroupId, {
        title: groupTitle.trim(),
        participantBotIds: selectedGroupBotIds,
        managerBotId: validManagerId
      });
    } else {
      createGroupChat(
        groupTitle.trim(),
        selectedGroupBotIds,
        undefined,
        validManagerId
      );
    }
    setEditingGroupId(null);
    setGroupTitle('');
    setSelectedGroupBotIds([]);
    setSelectedManagerBotId('');
    setIsGroupModalOpen(false);
  };

  return (
    <div
      className={`flex flex-col h-screen w-screen overflow-hidden font-sans select-none antialiased transition-colors ${
        isLight ? 'bg-[#f8fafc] text-neutral-900' : 'bg-[#070709] text-neutral-100'
      }`}
    >
      {/* BAŞLIK ÇUBUĞU (FRAMELESS DRAG REGION & PENCERE KONTROLLERİ) */}
      <TitleBar
        themeMode={themeMode}
        activeTitle={activeConversation?.title}
      />

      {/* İLK AÇILIŞ SİHİRBAZI & API ANAHTARI ZORUNLU GİRİŞ KAPISI */}
      <OnboardingModal
        isOpen={isGateBlocked}
        themeMode={themeMode}
        onComplete={completeOnboarding}
      />

      <div className="flex flex-1 min-h-0 w-full overflow-hidden">
        {/* SOL MENÜ */}
        <Sidebar
          userName={userName}
          bots={bots}
          conversations={conversations}
          activeConversationId={activeConversationId}
          unreadMailCount={unreadMailCount}
          activeTasksCount={activeTasksCount}
          isMailboxActive={isMailboxOpen}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
          onSelectConversation={(id) => {
            setActiveConversationId(id);
            setIsMailboxOpen(false);
          }}
          onOpenMailbox={() => setIsMailboxOpen(true)}
          onOpenTasksModal={() => setIsTasksModalOpen(true)}
          onOpenNewBotModal={handleOpenNewBot}
          onOpenNewGroupModal={() => {
            setEditingGroupId(null);
            setGroupTitle('');
            setSelectedGroupBotIds(bots.map((b) => b.id));
            setSelectedManagerBotId('');
            setIsGroupModalOpen(true);
          }}
          onEditGroup={handleOpenEditGroup}
          onDeleteGroup={handleDeleteGroup}
          onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
          onEditBot={handleOpenEditBot}
        />

        {/* ANA İÇERİK: POSTA KUTUSU (MAILBOX) VEYA SOHBET ALANI */}
        {isMailboxOpen ? (
          <MailboxView
            bots={bots}
            userName={userName}
            mailMessages={mailMessages}
            themeMode={themeMode}
            onSendMail={sendMail}
            onReplyMail={replyMail}
            onDeleteMail={deleteMail}
            onClose={() => setIsMailboxOpen(false)}
          />
        ) : (
          <ChatArea
            conversation={activeConversation}
            bots={bots}
            messages={messages}
            isLoading={isLoading}
            activeRespondingBotName={activeRespondingBotName}
            themeMode={themeMode}
            systemAccessMode={systemAccessMode}
            onUpdateSystemAccessMode={setSystemAccessMode}
            onSendMessage={sendMessage}
            onStopGeneration={stopGeneration}
            onClearMessages={clearMessages}
            onResolveTool={resolveToolCall}
            onOpenNewBotModal={handleOpenNewBot}
            onEditBot={handleOpenEditBot}
            onUpdateBotModel={(botId, modelId) => {
              const b = bots.find((x) => x.id === botId);
              if (b) updateBot(botId, { ...b, modelId });
            }}
            onUpdateBotEffort={(botId, effort) => {
              const b = bots.find((x) => x.id === botId);
              if (b) updateBot(botId, { ...b, effort });
            }}
            onUpdateWorkspacePath={updateConversationWorkspace}
            onUpdateGroupManager={updateConversationManager}
            onOpenMailbox={() => setIsMailboxOpen(true)}
            onSelectConversation={(id) => {
              setActiveConversationId(id);
              setIsMailboxOpen(false);
            }}
          />
        )}
      </div>

      {/* GÖRSELDEKİ BİREBİR KARAKTER OLUŞTURUCU (IMAGE 1 & 2) */}
      {isCharacterCreatorOpen && (
        <CharacterCreator
          isModal={true}
          themeMode={themeMode}
          onClose={() => setIsCharacterCreatorOpen(false)}
          onSave={(data) => {
            addBot({
              name: data.name,
              role: data.role,
              systemPrompt: data.systemPrompt || `Sen ${data.name} adında bir yapay zeka asistanısın.`,
              avatarShape: data.shape,
              avatarColor: data.color,
              avatarExpression: data.expression,
              modelId: 'gemini-3.8-flash'
            });
            setIsCharacterCreatorOpen(false);
          }}
        />
      )}

      {/* BOT DÜZENLEME MODALI */}
      <BotModal
        isOpen={isBotModalOpen}
        botToEdit={botToEdit}
        apiKeys={apiKeys}
        themeMode={themeMode}
        onClose={() => setIsBotModalOpen(false)}
        onSave={handleSaveBot}
        onDelete={deleteBot}
      />

      {/* API AYARLARI, COMPOSIO & MCP MODALI */}
      <UpdateBanner />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        userName={userName}
        themeMode={themeMode}
        onUpdateUserName={setUserName}
        systemAccessMode={systemAccessMode}
        onUpdateSystemAccessMode={setSystemAccessMode}
        apiKeys={apiKeys}
        onClose={() => setIsSettingsModalOpen(false)}
        onAddKey={addApiKey}
        onDeleteKey={deleteApiKey}
      />

      {/* OTONOM GÖREVLER (SCHEDULED TASKS) MODALI */}
      <TaskModal
        isOpen={isTasksModalOpen}
        onClose={() => setIsTasksModalOpen(false)}
        bots={bots}
        tasks={scheduledTasks}
        onAddTask={addScheduledTask}
        onToggleTask={toggleScheduledTask}
        onDeleteTask={deleteScheduledTask}
        onRunNow={runScheduledTaskNow}
        themeMode={themeMode}
      />

      {/* YENİ GRUP MODALI */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
          <div
            className={`border w-full max-w-md rounded-2xl shadow-2xl p-5 ${
              isLight ? 'bg-white border-neutral-200 text-neutral-900' : 'bg-[#0f0f14] border-white/[0.08] text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-xs flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-400" />{' '}
                {editingGroupId ? t('group.editGroupTitle') : t('group.newGroupTitle')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsGroupModalOpen(false);
                  setEditingGroupId(null);
                }}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-neutral-400 block mb-1">{t('group.titleLabel')}</label>
                <input
                  type="text"
                  required
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder={t('group.titlePlaceholder')}
                  className={`w-full rounded-xl px-3 py-2 text-xs border outline-none ${
                    isLight
                      ? 'bg-neutral-100 border-neutral-300 text-neutral-900 focus:border-blue-500'
                      : 'bg-[#16161d] border-white/[0.08] text-white focus:border-blue-500'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-semibold text-neutral-400">
                    {t('group.botsLabel')} ({selectedGroupBotIds.length}/{bots.length})
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGroupBotIds(bots.map((b) => b.id))}
                      className="text-[10px] text-blue-400 hover:underline cursor-pointer"
                    >
                      {t('common.all')}
                    </button>
                    <span className="text-neutral-600 text-[10px]">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGroupBotIds([]);
                        setSelectedManagerBotId('');
                      }}
                      className="text-[10px] text-neutral-400 hover:underline cursor-pointer"
                    >
                      {t('common.none')}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {bots.map((b) => {
                    const isChecked = selectedGroupBotIds.includes(b.id);
                    const isSelectedManager = isChecked && selectedManagerBotId === b.id;
                    return (
                      <label
                        key={b.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isChecked
                            ? 'border-blue-500 bg-blue-500/10'
                            : isLight
                            ? 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100'
                            : 'border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarRenderer
                            shape={b.avatarShape}
                            color={b.avatarColor}
                            expression={b.avatarExpression}
                            size="xs"
                            animate={false}
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              <span className="truncate">{b.name}</span>
                              {isSelectedManager && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 text-[9px] font-bold">
                                  <Crown className="w-2.5 h-2.5" />
                                  {t('group.managerBadge')}
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-neutral-400 block truncate">{b.role}</span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedGroupBotIds([...selectedGroupBotIds, b.id]);
                            } else {
                              setSelectedGroupBotIds(selectedGroupBotIds.filter((id) => id !== b.id));
                              if (selectedManagerBotId === b.id) {
                                setSelectedManagerBotId('');
                              }
                            }
                          }}
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {selectedGroupBotIds.length > 0 && (
                <div>
                  <label className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1.5 mb-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span>{t('group.managerLabel')}</span>
                  </label>
                  <select
                    aria-label={t('group.managerLabel')}
                    value={selectedManagerBotId}
                    onChange={(e) => setSelectedManagerBotId(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-xs border outline-none cursor-pointer ${
                      isLight
                        ? 'bg-neutral-100 border-neutral-300 text-neutral-900 focus:border-blue-500'
                        : 'bg-[#16161d] border-white/[0.08] text-white focus:border-blue-500'
                    }`}
                  >
                    <option value="">{t('group.managerAuto')}</option>
                    {bots
                      .filter((b) => selectedGroupBotIds.includes(b.id))
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.role})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                <div>
                  {editingGroupId && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = conversations.find((c) => c.id === editingGroupId);
                        if (target) handleDeleteGroup(target);
                      }}
                      className="px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {t('group.deleteGroup')}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsGroupModalOpen(false);
                      setEditingGroupId(null);
                    }}
                    className="px-3.5 py-1.5 text-xs text-neutral-400 hover:bg-neutral-200 dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
                  >
                    {t('group.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={!groupTitle.trim() || selectedGroupBotIds.length === 0}
                    className="px-4 py-1.5 text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />{' '}
                    {editingGroupId ? t('group.saveGroup') : t('group.createGroup')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </I18nProvider>
  );
};

export default App;
