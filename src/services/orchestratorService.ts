import { Bot, OrchestrationPlan, SubTaskPlan } from '../types';

export class OrchestratorService {
  /**
   * Karmaşık bir kullanıcı hedefini mevcut botların yeteneklerine göre alt görevlere böler.
   */
  public static decomposeTask(goal: string, availableBots: Bot[]): OrchestrationPlan {
    const cleanGoal = (goal || '').trim();
    if (!cleanGoal || availableBots.length === 0) {
      return {
        id: 'plan-' + Date.now(),
        originalGoal: cleanGoal,
        subTasks: [],
        createdAt: Date.now()
      };
    }

    const subTasks: SubTaskPlan[] = [];

    // Mevcut botların uzmanlık rollerine göre alt görev dağıtımı
    availableBots.forEach((bot, idx) => {
      const roleLower = (bot.role || '').toLowerCase();
      const nameLower = (bot.name || '').toLowerCase();

      let taskTitle = `${bot.name} Görevi`;
      let instruction = '';

      if (roleLower.includes('kod') || roleLower.includes('geliştirici') || roleLower.includes('yazılım') || roleLower.includes('dev')) {
        taskTitle = `Teknik Çözüm ve Kodlama (${bot.name})`;
        instruction = `"${cleanGoal}" hedefi için mimari yapıyı ve gereken kod bloklarını/komutları oluştur.`;
      } else if (roleLower.includes('araştır') || roleLower.includes('analiz') || roleLower.includes('istihbarat') || roleLower.includes('araştırmacı')) {
        taskTitle = `Gereksinim ve Araç Analizi (${bot.name})`;
        instruction = `"${cleanGoal}" hedefine ulaşmak için ihtiyaç duyulan kaynakları, kısıtları ve en iyi yöntemleri belirle.`;
      } else if (roleLower.includes('test') || roleLower.includes('güvenlik') || roleLower.includes('qa') || roleLower.includes('denetim')) {
        taskTitle = `Doğrulama ve Güvenlik Denetimi (${bot.name})`;
        instruction = `"${cleanGoal}" için olası güvenlik açıklarını, uç durumları ve doğrulama adımlarını test et.`;
      } else if (roleLower.includes('tasarım') || roleLower.includes('ui') || roleLower.includes('ux') || roleLower.includes('stil')) {
        taskTitle = `Kullanıcı Deneyimi ve Arayüz Tasarımı (${bot.name})`;
        instruction = `"${cleanGoal}" için kullanıcı arayüzü bileşenlerini ve görsel deneyimi planla.`;
      } else {
        // Genel Asistan veya Yönetici
        if (idx === 0) {
          taskTitle = `İş Akışı ve Strateji Yönetimi (${bot.name})`;
          instruction = `"${cleanGoal}" hedefini genel hatlarıyla özetle, ekibe yön ver ve ilk stratejik adımı at.`;
        } else {
          taskTitle = `Uzmanlık Değerlendirmesi (${bot.name})`;
          instruction = `"${cleanGoal}" konusunu ${bot.role} bakış açısıyla ele alarak çözüme katkı sağla.`;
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
   * Oluşturulan orkestrasyon planını kullanıcıya sunulacak markdown formatına dönüştürür.
   */
  public static formatPlanMarkdown(plan: OrchestrationPlan): string {
    if (!plan || plan.subTasks.length === 0) return '';

    const lines = [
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
    lines.push(`*Ekip üyeleri yukarıdaki dağılıma göre sırayla devreye girerek görevi tamamlayacaktır.*`);
    return lines.join('\n');
  }

  /**
   * Çoklu bot oturumunda mevcut botun sırası geldiğinde ona özel odaklanmış prompt üretir.
   */
  public static generateCoordinatedPrompt(
    plan: OrchestrationPlan,
    currentBot: Bot,
    turnIndex: number
  ): string {
    const assignedTask = plan.subTasks.find((st) => st.assignedBotId === currentBot.id);
    if (!assignedTask) {
      return `Kullanıcı Hedefi: "${plan.originalGoal}". Lütfen ${currentBot.role} olarak katkını sun.`;
    }

    return `[ORKESTRASYON GÖREV ATAMASI - SIRA: ${turnIndex + 1}/${plan.subTasks.length}]
Asıl Kullanıcı Hedefi: "${plan.originalGoal}"
Sana Atanan Alt Görev: "${assignedTask.title}"
Talimat: ${assignedTask.instruction}
Lütfen doğrudan bu görev tanımına odaklan ve ekibin diğer üyeleriyle uyumlu bir çözüm üret.`;
  }
}
