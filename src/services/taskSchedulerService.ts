import { ScheduledTask } from '../types';

export type TaskExecutionHandler = (task: ScheduledTask) => Promise<void>;

export class TaskSchedulerService {
  private static timerId: any = null;
  private static handler: TaskExecutionHandler | null = null;
  private static isRunning = false;

  public static setHandler(handler: TaskExecutionHandler) {
    this.handler = handler;
  }

  public static start(getTasks: () => ScheduledTask[], updateTask: (task: ScheduledTask) => void) {
    if (this.timerId) return;

    // Her 15 saniyede bir bekleyen otonom görevleri kontrol et
    this.timerId = setInterval(async () => {
      if (this.isRunning || !this.handler) return;

      const now = Date.now();
      const tasks = getTasks();

      for (const task of tasks) {
        if (task.enabled && now >= task.nextRun) {
          this.isRunning = true;
          try {
            // Görev zamanlamasını hemen güncelle ki mükerrer çalışmasın
            const updated: ScheduledTask = {
              ...task,
              lastRun: now,
              nextRun: task.intervalMinutes > 0 ? now + task.intervalMinutes * 60 * 1000 : now,
              enabled: task.intervalMinutes > 0
            };
            updateTask(updated);

            // Handler'ı çalıştır
            await this.handler(task);
          } catch (err) {
            console.error(`Task ${task.title} execution error:`, err);
          } finally {
            this.isRunning = false;
          }
        }
      }
    }, 15000);
  }

  public static stop() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
