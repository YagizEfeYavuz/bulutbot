export type AvatarShape =
  | 'circle'    // Dairesel form
  | 'pebble'    // Çakıl taşı formu
  | 'squircle'  // Yuvarlak kare
  | 'capsule'   // Kapsül formu
  | 'triangle'  // Üçgen form
  | 'hexagon'   // Altıgen form
  | 'cloud'     // Bulut formu
  | 'droplet'   // Su damlası formu
  | 'star'      // Yıldız formu (BulutBot Özgün)
  | 'diamond'   // Elmas formu (BulutBot Özgün)
  | 'shield'    // Kalkan formu (BulutBot Özgün)
  | 'chip'      // Mikroçip formu (BulutBot Özgün)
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

export type ApiProvider = 'gemini' | 'openai' | 'anthropic' | 'nvidia' | 'groq' | 'openrouter' | 'github' | 'mail' | 'composio' | 'ollama' | 'lmstudio' | 'agy';

export type EffortLevel = 'default' | 'thinking' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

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
  backend?: 'api' | 'agy' | 'local';
  effort?: EffortLevel;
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
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  attachedImages?: AttachedImage[];
}

export interface Conversation {
  id: string;
  title: string;
  isGroup: boolean;
  participantBotIds: string[];
  managerBotId?: string;
  workspacePath?: string;
  botSessionIds?: Record<string, string>;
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

export interface UpdateStatusPayload {
  status: 'idle' | 'checking' | 'available' | 'up-to-date' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

export interface AgyRunTurnOptions {
  prompt: string;
  cwd?: string;
  model?: string;
  effort?: EffortLevel;
  conversationId?: string;
  mode?: 'auto' | 'accept-edits' | 'plan';
  fullAccess?: boolean;
}

export interface AgyRunTurnResult {
  success: boolean;
  conversationId?: string;
  response?: string;
  status?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    thinking_tokens?: number;
    cache_read_tokens?: number;
    total_tokens?: number;
  } | null;
  stderr?: string;
  error?: string;
}

export interface AgyUsageBucket {
  id: string;
  name: string;
  description?: string;
  window: string;
  remaining_fraction: number;
  reset_time?: string;
}

export interface AgyUsageGroup {
  name: string;
  description?: string;
  buckets: AgyUsageBucket[];
}

export interface BulutbotAPI {
  platform: string;
  version: string;
  execCommand: (command: string, cwd?: string) => Promise<{
    success: boolean;
    code: number;
    stdout: string;
    stderr: string;
    cwd: string;
  }>;
  mcpCall?: (
    server: {
      transport: string;
      url?: string;
      command?: string;
      args?: string[];
      headers?: Record<string, string>;
    },
    method: 'tools/list' | 'tools/call',
    params?: Record<string, unknown>
  ) => Promise<{ success: boolean; result?: any; error?: string }>;
  getSystemInfo: () => Promise<SystemInfo>;
  getLocale: () => Promise<string>;
  getSystemLocale?: () => Promise<string>;
  selectDirectory?: () => Promise<{ success: boolean; canceled?: boolean; path?: string }>;
  agyListModels?: () => Promise<{ success: boolean; models: { id: string; name: string }[]; error?: string }>;
  agyGetUsage?: () => Promise<{ success: boolean; groups: AgyUsageGroup[]; error?: string }>;
  agyRunTurn?: (options: AgyRunTurnOptions) => Promise<AgyRunTurnResult>;
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
  checkForUpdates?: () => Promise<{ success: boolean; devMode?: boolean; currentVersion?: string; version?: string; message?: string }>;
  downloadUpdate?: () => Promise<{ success: boolean; message?: string }>;
  installUpdate?: () => Promise<{ success: boolean }>;
  onUpdateStatus?: (callback: (data: UpdateStatusPayload) => void) => () => void;
}

