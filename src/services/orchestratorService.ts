import { Bot, OrchestrationPlan, SubTaskPlan } from '../types';

export type BotStage = 'management' | 'planning' | 'design' | 'coding' | 'review' | 'general';

export class OrchestratorService {
  /**
   * Görevin kod yazma / yazılım geliştirme ile ilgili olup olmadığını belirler (TR & EN).
   */
  public static isCodingTopic(goal: string): boolean {
    const lower = (goal || '').toLowerCase();
    return /\b(kod|yaz|yazılım|script|bug|hata|api|ts|tsx|js|jsx|py|python|java|rust|go|c\+\+|html|css|react|node|sql|refactor|derle|build|fonksiyon|bileşen|component|endpoint|test|uygulama|program|code|write|coding|develop|implement|software|debug|fix|function|database|backend|frontend|app)\b/.test(lower);
  }

  /**
   * Botun rolüne, adına veya kullanıcının seçtiği yönetici bot kimliğine göre iş akışı aşamasını belirler (TR & EN).
   */
  public static classifyBotStage(bot: Bot, managerBotId?: string): BotStage {
    if (managerBotId && bot.id === managerBotId) {
      return 'management';
    }
    const text = `${bot.name || ''} ${bot.role || ''}`.toLocaleLowerCase('tr-TR');
    // Kullanıcı açıkça başka bir yönetici seçmediyse rolünde yönetici/şef geçen botu yönetim aşamasına al
    if (!managerBotId && /(yönetici|manager|lead|şef|koordinatör|supervisor)/.test(text)) {
      return 'management';
    }
    if (/(mimar|architect|plan|planner|stratej|strateg|analiz|analist|analyst|araştır|research)/.test(text)) {
      return 'planning';
    }
    if (/(kod|coder|geliştirici|developer|yazılım|software|\bdev\b|mühendis|engineer|backend|frontend|fullstack)/.test(text)) {
      return 'coding';
    }
    if (/(tasarım|designer|\bui\b|\bux\b|stil|style)/.test(text)) {
      return 'design';
    }
    if (/(test|tester|\bqa\b|güvenlik|security|denetim|audit|review|doğrula|verify)/.test(text)) {
      return 'review';
    }
    return 'general';
  }

  /**
   * Mevcut bot işini bitirdiğinde bir sonraki aşama için en önemli ekip arkadaşını seçer.
   * Örn: Yönetici -> Planlayıcı/Kodlayıcı, Plan yapan -> Kodlayıcı, Kodlayıcı -> Test/Denetim.
   */
  public static selectNextImportantBot(
    currentBot: Bot,
    goal: string,
    availableBots: Bot[],
    spokenBotIds: Set<string>,
    managerBotId?: string
  ): Bot | null {
    const remaining = availableBots.filter((b) => b.id !== currentBot.id && !spokenBotIds.has(b.id));
    if (remaining.length === 0) return null;

    const currentStage = this.classifyBotStage(currentBot, managerBotId);
    const coding = this.isCodingTopic(goal);

    let priorityOrder: BotStage[];
    if (currentStage === 'management') {
      priorityOrder = coding
        ? ['planning', 'coding', 'design', 'review', 'general', 'management']
        : ['planning', 'design', 'coding', 'review', 'general', 'management'];
    } else if (currentStage === 'planning') {
      priorityOrder = ['coding', 'design', 'review', 'general', 'management', 'planning'];
    } else if (currentStage === 'design') {
      priorityOrder = ['coding', 'review', 'planning', 'general', 'management', 'design'];
    } else if (currentStage === 'coding') {
      priorityOrder = ['review', 'design', 'planning', 'management', 'general', 'coding'];
    } else if (currentStage === 'review') {
      priorityOrder = ['coding', 'management', 'general', 'planning', 'design', 'review'];
    } else {
      priorityOrder = coding
        ? ['management', 'planning', 'coding', 'review', 'design', 'general']
        : ['management', 'planning', 'coding', 'design', 'review', 'general'];
    }

    for (const stage of priorityOrder) {
      const match = remaining.find((b) => this.classifyBotStage(b, managerBotId) === stage);
      if (match) return match;
    }

    return remaining[0];
  }

  /**
   * Mesajın son satırındaki @BotAdı etiketlerini sıraya göre döndürür.
   * Son satırda etiket yoksa boş dizi döner.
   */
  public static extractLastLineMentionedBots(text: string, availableBots: Bot[]): Bot[] {
    if (!text || availableBots.length === 0) return [];
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return [];
    const lastLine = lines[lines.length - 1];
    return this.extractMentionedBotsInOrder(lastLine, availableBots);
  }

  private static normalizeTrAscii(text: string): string {
    return text
      .toLocaleLowerCase('tr-TR')
      .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[ch] || ch));
  }

  /**
   * Metin içindeki @BotAdı etiketlerini metinde geçtikleri sıraya göre (tekrarsız) döndürür.
   * Uzun isimler önce eşleştirilir ve Türkçe büyük/küçük harf, ASCII ve benzersiz ilk kelime uyumludur.
   */
  public static extractMentionedBotsInOrder(text: string, availableBots: Bot[]): Bot[] {
    if (!text || availableBots.length === 0) return [];
    const lowerText = text.toLocaleLowerCase('tr-TR');
    const normText = this.normalizeTrAscii(text);
    const byLengthDesc = [...availableBots].sort((a, b) => (b.name?.length || 0) - (a.name?.length || 0));
    const occupied: [number, number][] = [];
    const matches: { index: number; bot: Bot }[] = [];
    const matchedBotIds = new Set<string>();

    const collectMatches = (
      haystack: string,
      getNeedle: (bot: Bot) => string | null,
      requireBoundary: boolean
    ) => {
      for (const bot of byLengthDesc) {
        if (!bot.name || matchedBotIds.has(bot.id)) continue;
        const needle = getNeedle(bot);
        if (!needle) continue;
        let searchFrom = 0;
        while (searchFrom < haystack.length) {
          const idx = haystack.indexOf(needle, searchFrom);
          if (idx === -1) break;
          const end = idx + needle.length;
          const boundaryOk = !requireBoundary || end >= haystack.length || !/[\p{L}\p{N}_]/u.test(haystack[end]);
          const overlaps = occupied.some(([s, e]) => idx < e && end > s);
          if (boundaryOk && !overlaps) {
            occupied.push([idx, end]);
            matches.push({ index: idx, bot });
            matchedBotIds.add(bot.id);
            break;
          }
          searchFrom = end;
        }
      }
    };

    // 1. Tam isim eşleşmesi (@Bot Adı)
    collectMatches(lowerText, (bot) => `@${bot.name.toLocaleLowerCase('tr-TR')}`, false);

    // 2. Türkçe karakter normalizasyonlu tam isim eşleşmesi (@Gelistirici -> Geliştirici)
    collectMatches(normText, (bot) => `@${this.normalizeTrAscii(bot.name)}`, true);

    // 3. Çok kelimeli bot adlarında benzersiz ilk kelime eşleşmesi (@Bulut -> Bulut Bot)
    const firstWordCounts = new Map<string, number>();
    for (const bot of availableBots) {
      const first = this.normalizeTrAscii(bot.name || '').trim().split(/\s+/)[0];
      if (first) firstWordCounts.set(first, (firstWordCounts.get(first) || 0) + 1);
    }
    collectMatches(
      normText,
      (bot) => {
        const parts = this.normalizeTrAscii(bot.name || '').trim().split(/\s+/);
        if (parts.length < 2 || parts[0].length < 2) return null;
        return firstWordCounts.get(parts[0]) === 1 ? `@${parts[0]}` : null;
      },
      true
    );

    matches.sort((a, b) => a.index - b.index);
    return matches.map((m) => m.bot);
  }

  /**
   * İlk görev tamamlandıktan sonra konuyla ilgili plan yapması için en uygun botu seçer.
   */
  public static selectBestPlannerForTopic(
    goal: string,
    availableBots: Bot[],
    excludeIds: Set<string>,
    managerBotId?: string
  ): Bot | null {
    const candidates = availableBots.filter((b) => !excludeIds.has(b.id));
    if (candidates.length === 0) return null;

    if (managerBotId) {
      const explicitManager = candidates.find((b) => b.id === managerBotId);
      if (explicitManager) return explicitManager;
    }

    const lower = (goal || '').toLocaleLowerCase('tr-TR');
    const words = lower.split(/\s+/).filter((w) => w.length > 3);

    const scored = candidates.map((bot) => {
      const roleText = `${bot.name || ''} ${bot.role || ''} ${bot.systemPrompt || ''}`.toLocaleLowerCase('tr-TR');
      let score = 0;
      const stage = this.classifyBotStage(bot, managerBotId);
      if (stage === 'management' || stage === 'planning') score += 5;
      if (/(plan|mimar|stratej|yönetici|architect|planner|lead)/.test(roleText)) score += 3;
      for (const w of words) {
        if (roleText.includes(w)) score += 1;
      }
      return { bot, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.bot || null;
  }

  /**
   * Botları iş akışı aşamasına göre (Yönetim -> Planlama -> Tasarım -> Kodlama -> Test/Denetim -> Genel) sıralar.
   */
  public static sortBotsByWorkflowStage(bots: Bot[], managerBotId?: string): Bot[] {
    const order: Record<BotStage, number> = {
      management: 0,
      planning: 1,
      design: 2,
      coding: 3,
      review: 4,
      general: 5
    };
    return [...bots].sort((a, b) => order[this.classifyBotStage(a, managerBotId)] - order[this.classifyBotStage(b, managerBotId)]);
  }

  /**
   * Kullanıcı @etiketi kullanmadığında görev metnine göre en uygun bot(lar)ı otomatik seçer (TR & EN).
   */
  public static selectRelevantBotsForTask(goal: string, availableBots: Bot[], managerBotId?: string): Bot[] {
    if (availableBots.length <= 2) return this.sortBotsByWorkflowStage(availableBots, managerBotId);
    const lower = (goal || '').toLowerCase();

    // Kullanıcı açıkça tüm ekibi çağırıyorsa hepsini iş akışı sırasıyla döndür
    if (/\b(hepiniz|herkes|tüm ekip|bütün botlar|all bots|everyone|all team|whole team)\b/.test(lower)) {
      return this.sortBotsByWorkflowStage(availableBots, managerBotId);
    }

    const domainKeywords: { pattern: RegExp; roleHints: string[] }[] = [
      {
        pattern: /\b(kod|yaz|script|bug|hata|api|ts|tsx|js|python|refactor|derle|build|fonksiyon|code|write|coding|develop|implement|software|debug|fix|function|backend|frontend|app)\b/,
        roleHints: ['kod', 'geliştirici', 'yazılım', 'dev', 'mühendis', 'coder', 'developer', 'software', 'engineer', 'backend', 'frontend']
      },
      {
        pattern: /\b(plan|mimari|tasarla|strateji|yapı|analiz|architect|architecture|design|strategy|structure|analyze|analysis|roadmap)\b/,
        roleHints: ['mimar', 'strateji', 'yönetici', 'analiz', 'plan', 'architect', 'strategist', 'manager', 'lead', 'analyst', 'planner']
      },
      {
        pattern: /\b(tasarım|ui|ux|arayüz|renk|buton|css|stil|ekran|interface|layout|color|button|style|screen|mockup)\b/,
        roleHints: ['tasarım', 'ui', 'ux', 'stil', 'designer', 'style']
      },
      {
        pattern: /\b(test|güvenlik|denetim|qa|doğrula|kontrol|security|audit|verify|check|review|lint)\b/,
        roleHints: ['test', 'güvenlik', 'qa', 'denetim', 'tester', 'security', 'audit', 'review']
      },
      {
        pattern: /\b(gmail|mail|eposta|e-posta|takvim|calendar|drive|docs|sheets|slides|email|inbox|schedule)\b/,
        roleHints: ['asistan', 'ofis', 'mail', 'genel', 'sekreter', 'assistant', 'office', 'general', 'secretary']
      }
    ];

    const scored = availableBots.map((bot) => {
      const roleText = `${bot.name} ${bot.role} ${bot.systemPrompt}`.toLowerCase();
      let score = 0;

      for (const dk of domainKeywords) {
        if (dk.pattern.test(lower)) {
          if (dk.roleHints.some((h) => roleText.includes(h))) {
            score += 3;
          }
        }
      }

      // Doğrudan görevdeki kelimelerin bot rolüyle örtüşmesi
      const words = lower.split(/\s+/).filter((w) => w.length > 3);
      for (const w of words) {
        if (roleText.includes(w)) score += 1;
      }

      return { bot, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const positive = scored.filter((s) => s.score > 0).map((s) => s.bot);

    let selected: Bot[];
    if (positive.length >= 2) {
      selected = positive.slice(0, 3);
    } else if (positive.length === 1) {
      const second = availableBots.find((b) => b.id !== positive[0].id);
      selected = second ? [positive[0], second] : positive;
    } else {
      // Eşleşme yoksa ilk 2-3 botu iş akışı sırasıyla görevlendir
      selected = this.sortBotsByWorkflowStage(availableBots.slice(0, Math.min(3, availableBots.length)), managerBotId);
    }

    if (managerBotId) {
      const manager = availableBots.find((b) => b.id === managerBotId);
      if (manager) {
        selected = [manager, ...selected.filter((b) => b.id !== manager.id)].slice(0, 3);
      }
    }
    return selected;
  }

  /**
   * Karmaşık bir kullanıcı hedefini mevcut botların yeteneklerine göre alt görevlere böler (TR & EN).
   */
  public static decomposeTask(
    goal: string,
    availableBots: Bot[],
    language: 'tr' | 'en' = 'tr',
    managerBotId?: string
  ): OrchestrationPlan {
    const cleanGoal = (goal || '').trim();
    if (!cleanGoal || availableBots.length === 0) {
      return {
        id: 'plan-' + Date.now(),
        originalGoal: cleanGoal,
        subTasks: [],
        createdAt: Date.now()
      };
    }

    const isEn = language === 'en';
    const subTasks: SubTaskPlan[] = [];

    availableBots.forEach((bot, idx) => {
      const stage = this.classifyBotStage(bot, managerBotId);

      let taskTitle = isEn ? `${bot.name} Task` : `${bot.name} Görevi`;
      let instruction = '';

      if (stage === 'management') {
        taskTitle = isEn ? `Workflow & Strategy (${bot.name})` : `İş Akışı ve Strateji Yönetimi (${bot.name})`;
        instruction = isEn
          ? `Summarize "${cleanGoal}", coordinate the team, and take the first strategic step.`
          : `"${cleanGoal}" hedefini genel hatlarıyla özetle, ekibe yön ver ve ilk stratejik adımı at.`;
      } else if (stage === 'coding') {
        taskTitle = isEn ? `Technical Solution & Coding (${bot.name})` : `Teknik Çözüm ve Kodlama (${bot.name})`;
        instruction = isEn
          ? `Implement the architecture, code blocks, or commands needed for "${cleanGoal}".`
          : `"${cleanGoal}" hedefi için mimari yapıyı ve gereken kod bloklarını/komutları oluştur.`;
      } else if (stage === 'planning') {
        taskTitle = isEn ? `Planning & Architecture Analysis (${bot.name})` : `Planlama ve Mimari Analiz (${bot.name})`;
        instruction = isEn
          ? `Define the plan, requirements, constraints, and best approach for "${cleanGoal}".`
          : `"${cleanGoal}" hedefine ulaşmak için planı, gereksinimleri, kısıtları ve en iyi yaklaşımı belirle.`;
      } else if (stage === 'review') {
        taskTitle = isEn ? `Verification & Security Audit (${bot.name})` : `Doğrulama ve Güvenlik Denetimi (${bot.name})`;
        instruction = isEn
          ? `Review "${cleanGoal}" for edge cases, security issues, and verification steps.`
          : `"${cleanGoal}" için olası güvenlik açıklarını, uç durumları ve doğrulama adımlarını test et.`;
      } else if (stage === 'design') {
        taskTitle = isEn ? `UX & Interface Design (${bot.name})` : `Kullanıcı Deneyimi ve Arayüz Tasarımı (${bot.name})`;
        instruction = isEn
          ? `Plan the UI components and visual experience for "${cleanGoal}".`
          : `"${cleanGoal}" için kullanıcı arayüzü bileşenlerini ve görsel deneyimi planla.`;
      } else {
        if (idx === 0) {
          taskTitle = isEn ? `Workflow & Strategy (${bot.name})` : `İş Akışı ve Strateji Yönetimi (${bot.name})`;
          instruction = isEn
            ? `Summarize "${cleanGoal}", guide the team, and take the first strategic step.`
            : `"${cleanGoal}" hedefini genel hatlarıyla özetle, ekibe yön ver ve ilk stratejik adımı at.`;
        } else {
          taskTitle = isEn ? `Expert Assessment (${bot.name})` : `Uzmanlık Değerlendirmesi (${bot.name})`;
          instruction = isEn
            ? `Contribute to "${cleanGoal}" from your ${bot.role} perspective.`
            : `"${cleanGoal}" konusunu ${bot.role} bakış açısıyla ele alarak çözüme katkı sağla.`;
        }
      }

      subTasks.push({
        id: `task-${idx + 1}-${Date.now().toString(36)}`,
        title: taskTitle,
        assignedBotId: bot.id,
        assignedBotName: bot.name,
        assignedBotRole: bot.role,
        instruction,
        status: 'pending'
      });
    });

    return {
      id: 'plan-' + Date.now(),
      originalGoal: cleanGoal,
      subTasks,
      createdAt: Date.now()
    };
  }

  /**
   * Oluşturulan orkestrasyon planını kullanıcıya sunulacak markdown formatına dönüştürür (TR & EN).
   */
  public static formatPlanMarkdown(plan: OrchestrationPlan, language: 'tr' | 'en' = 'tr'): string {
    if (!plan || plan.subTasks.length === 0) return '';
    const isEn = language === 'en';

    const lines = isEn
      ? [
          `### 📋 Multi-Agent Task Distribution Plan (Supervisor Orchestration)`,
          `**Primary Goal:** ${plan.originalGoal}`,
          '',
          `| No | Assigned Bot | Role | Sub-Task |`,
          `|---|---|---|---|`
        ]
      : [
          `### 📋 Çoklu Ajan Görev Dağıtım Planı (Supervisor Orchestration)`,
          `**Asıl Hedef:** ${plan.originalGoal}`,
          '',
          `| No | Görevli Bot | Rol | Alt Görev |`,
          `|---|---|---|---|`
        ];

    plan.subTasks.forEach((st, idx) => {
      lines.push(`| ${idx + 1} | **${st.assignedBotName}** | ${st.assignedBotRole} | ${st.title} |`);
    });

    lines.push('');
    lines.push(
      isEn
        ? `*Team members will step in sequentially according to the distribution above to complete the task.*`
        : `*Ekip üyeleri yukarıdaki dağılıma göre sırayla devreye girerek görevi tamamlayacaktır.*`
    );
    return lines.join('\n');
  }

  /**
   * Çoklu bot oturumunda mevcut botun sırası geldiğinde ona özel odaklanmış prompt üretir (TR & EN).
   */
  public static generateCoordinatedPrompt(
    plan: OrchestrationPlan,
    currentBot: Bot,
    turnIndex: number,
    language: 'tr' | 'en' = 'tr'
  ): string {
    const isEn = language === 'en';
    const assignedTask = plan.subTasks.find((st) => st.assignedBotId === currentBot.id);
    if (!assignedTask) {
      return isEn
        ? `User Goal: "${plan.originalGoal}". Please contribute as ${currentBot.role}.`
        : `Kullanıcı Hedefi: "${plan.originalGoal}". Lütfen ${currentBot.role} olarak katkını sun.`;
    }

    if (isEn) {
      return `[ORCHESTRATION TASK ASSIGNMENT - TURN: ${turnIndex + 1}/${plan.subTasks.length}]
Primary User Goal: "${plan.originalGoal}"
Assigned Sub-Task: "${assignedTask.title}"
Instruction: ${assignedTask.instruction}
Focus directly on this task and coordinate cleanly with the rest of the team.`;
    }

    return `[ORKESTRASYON GÖREV ATAMASI - SIRA: ${turnIndex + 1}/${plan.subTasks.length}]
Asıl Kullanıcı Hedefi: "${plan.originalGoal}"
Sana Atanan Alt Görev: "${assignedTask.title}"
Talimat: ${assignedTask.instruction}
Lütfen doğrudan bu görev tanımına odaklan ve ekibin diğer üyeleriyle uyumlu bir çözüm üret.`;
  }
}
