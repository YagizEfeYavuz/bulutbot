import { Bot, Conversation, MailMessage } from '../types';

export const DEFAULT_INITIAL_BOT: Bot = {
  id: 'bot-1',
  name: 'Bulut Bot',
  role: 'Akıllı Asistan',
  systemPrompt: `Sen Bulut Bot adında bir yapay zeka asistanısın. Kullanıcıya nazik, doğrudan ve net çözümler sunarsın.`,
  avatarShape: 'cloud',
  avatarColor: 'blue',
  avatarExpression: 'happy',
  modelId: 'gemini-2.5-flash'
};

export const DEFAULT_CONVERSATIONS: Conversation[] = [
  {
    id: 'dm-bot-1',
    title: 'Bulut Bot',
    isGroup: false,
    participantBotIds: ['bot-1'],
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
];

export const INITIAL_MAILS: MailMessage[] = [
  {
    id: 'mail-1',
    senderId: 'bot-1',
    senderName: 'Bulut Bot',
    senderAvatar: { shape: 'cloud', color: 'blue', expression: 'happy' },
    recipientId: 'user',
    recipientName: 'Kullanıcı',
    subject: 'BulutBot Sistemine Hoş Geldiniz! 📬',
    body: `Selam,\n\nYeni bot odaklı komuta merkezine hoş geldin. Artık botlara doğrudan buradan mektup yazabilir, görev atayabilir ve yanıtlarını rapor formatında alabilirsin.\n\nİstediğin zaman sol menüden "Yeni İleti Yaz" diyerek bana veya diğer botlara yazabilirsin!\n\nSevgiler,\nBulut Bot`,
    timestamp: Date.now() - 3600000,
    status: 'read'
  }
];
