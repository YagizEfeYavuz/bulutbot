export type AvatarShape =
  | 'circle'    // Dairesel form
  | 'pebble'    // Çakıl taşı formu
  | 'squircle'  // Yuvarlak kare
  | 'capsule'   // Kapsül formu
  | 'triangle'  // Üçgen form
  | 'hexagon'   // Altıgen form
  | 'cloud'     // Bulut formu
  | 'droplet'   // Su damlası formu
  | 'star'      // Yıldız formu (FareBot Özgün)
  | 'diamond'   // Elmas formu (FareBot Özgün)
  | 'shield'    // Kalkan formu (FareBot Özgün)
  | 'chip'      // Mikroçip formu (FareBot Özgün)
  | 'bubble';   // Geriye dönük uyumluluk

export type AvatarExpression =
  | 'neutral'      // Doğal / Normal (slanted capsules)
  | 'attentive'    // Dikkatli (dik kapsüller)
  | 'surprised'    // Şaşkın (açık yuvarlaklar)
  | 'excited'      // Heyecanlı (geniş kavisler)
  | 'happy'        // Mutlu (^ ^ yaylar)
  | 'laughing'     // Gülen (kısık yaylar)
  | 'angry'        // Kızgın (\ / içe eğik)
  | 'sad'          // Üzgün (/ \ aşağı eğik)
  | 'scared'       // Korkmuş (. . minik noktalar)
  | 'suspicious'   // Şüpheci (biri kısık, biri normal)
  | 'confused'     // Kafası karışık (biri yukarıda biri aşağıda)
  | 'curious'      // Meraklı (büyük ve eğik)
  | 'proud'        // Gururlu (yukarı bakan kendinden emin)
  | 'shy'          // Utangaç (aşağı yana bakan)
  | 'unimpressed'  // Etkilenmemiş (- - düz çizgiler)
  | 'sleepy';      // Uykulu (_ _ kapalı çizgiler)

export type AvatarColor =
  | 'black'     // Siyah (#18181b)
  | 'brown'     // Kahverengi (#78350f)
  | 'red'       // Kırmızı (#ef4444)
  | 'orange'    // Turuncu (#f97316)
  | 'yellow'    // Sarı (#eab308)
  | 'green'     // Yeşil (#10b981)
  | 'mint'      // Nane / Camgöbeği (#14b8a6)
  | 'blue'      // Mavi (#3b82f6)
  | 'purple'    // Mor (#8b5cf6)
  | 'pink'      // Pembe (#ec4899)
  | 'grey'      // Gri (#9ca3af)
  | 'white'     // Beyaz (#f4f4f5)
  | 'silver'    // Geriye dönük uyumluluk
  | 'teal'      // Geriye dönük uyumluluk
  | 'gold';     // Geriye dönük uyumluluk

export type ThemeMode = 'dark' | 'light';

export type ApiProvider = 'gemini' | 'openai' | 'groq' | 'openrouter' | 'github' | 'mail' | 'composio' | 'ollama';

export interface ApiKeyConfig {
  id: string;
  name: string;
  provider: ApiProvider;
  key: string;
  endpoint?: string;
  modelName?: string;
  createdAt: number;
}

export interface Bot {
  id: string;
  name: string;
  role: string;
  systemPrompt: string;
  avatarShape: AvatarShape;
  avatarColor: AvatarColor;
  avatarExpression?: AvatarExpression;
  modelId: string;
  apiKeyId?: string;
  systemAccessMode?: SystemAccessMode;
  tools?: {
    github: boolean;
    terminal: boolean;
    mail: boolean;
    webSearch: boolean;
    composio?: boolean;
  };
}

export type SystemAccessMode = 'permission_required' | 'full_access';

export interface ToolCall {
  id: string;
  name: string;
  params: Record<string, any>;
  result?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  status: 'pending' | 'approved' | 'running' | 'completed' | 'failed' | 'rejected';
}

export interface AttachedImage {
  id: string;
  url: string;
  mimeType: string;
  base64Data: string;
  name?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole?: string;
  senderAvatar: {
    shape: AvatarShape;
    color: AvatarColor;
    expression?: AvatarExpression;
  };
  content: string;
  timestamp: number;
  toolCalls?: ToolCall[];
  attachedImages?: AttachedImage[];
}

export interface Conversation {
  id: string;
  title: string;
  isGroup: boolean;
  participantBotIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MailMessage {
  id: string;
  senderId: string; // 'user' veya bot.id
  senderName: string;
  senderAvatar: {
    shape: AvatarShape;
    color: AvatarColor;
    expression?: AvatarExpression;
  };
  recipientId: string; // bot.id veya 'user'
  recipientName: string;
  subject: string;
  body: string;
  timestamp: number;
  status: 'unread' | 'read' | 'replied';
  replyContent?: string;
  replyTimestamp?: number;
}

export interface ScheduledTask {
  id: string;
  botId: string;
  title: string;
  prompt: string;
  intervalMinutes: number; // 0: tek seferlik, >0: periyodik dakika
  lastRun?: number;
  nextRun: number;
  enabled: boolean;
  notifyVia: 'mailbox' | 'chat';
}

export interface ComposioConfig {
  apiKey: string;
  serverUrl: string;
  enabledToolkits: string[];
  status: 'connected' | 'disconnected' | 'needs_key';
}

export interface BotMemoryItem {
  id: string;
  botId: string;
  key: string;
  content: string;
  category: 'fact' | 'preference' | 'instruction' | 'context';
  timestamp: number;
}

export interface SubTaskPlan {
  id: string;
  title: string;
  assignedBotId: string;
  assignedBotName: string;
  assignedBotRole: string;
  instruction: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface OrchestrationPlan {
  id: string;
  originalGoal: string;
  subTasks: SubTaskPlan[];
  createdAt: number;
}

export interface SystemInfo {
  success: boolean;
  platform: string;
  release: string;
  arch: string;
  hostname: string;
  username: string;
  homedir: string;
  totalMemMb: number;
  freeMemMb: number;
  uptimeHours: string;
  error?: string;
}

export interface FarebotAPI {
  platform: string;
  version: string;
  execCommand: (command: string, cwd?: string) => Promise<{
    success: boolean;
    code: number;
    stdout: string;
    stderr: string;
    cwd: string;
  }>;
  readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>;
  writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
  getSystemInfo: () => Promise<SystemInfo>;
  getLocale: () => Promise<string>;
  getSystemLocale?: () => Promise<string>;
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
}

export type BulutbotAPI = FarebotAPI;
