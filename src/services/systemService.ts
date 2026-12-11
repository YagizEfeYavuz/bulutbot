// Frontend System API Service (Electron IPC Wrapper)
import { BulutbotAPI, SystemInfo } from '../types';

declare global {
  interface Window {
    bulutbotAPI?: BulutbotAPI;
  }
}

export class SystemService {
  public static isAvailable(): boolean {
    return typeof window !== 'undefined' && !!window.bulutbotAPI?.execCommand;
  }

  public static async execCommand(
    command: string,
    cwd?: string
  ): Promise<{ success: boolean; stdout: string; stderr: string; code: number }> {
    if (!command || !command.trim()) {
      return { success: false, code: -1, stdout: '', stderr: 'Komut boş olamaz.' };
    }

    // Tehlikeli komut engelleme yetkili tarafta (Electron ana süreci, electron/commandGuard.cjs) yapılır.
    if (this.isAvailable()) {
      try {
        const res = await window.bulutbotAPI!.execCommand(command, cwd);
        return res;
      } catch (err: any) {
        return {
          success: false,
          code: 1,
          stdout: '',
          stderr: err.message || 'Komut çalıştırılırken bilinmeyen bir hata oluştu.'
        };
      }
    }

    return {
      success: false,
      code: 127,
      stdout: '',
      stderr: 'Komut çalıştırma yalnızca masaüstü uygulamasında kullanılabilir.'
    };
  }

  public static async getSystemInfo(): Promise<SystemInfo> {
    if (this.isAvailable() && window.bulutbotAPI?.getSystemInfo) {
      return await window.bulutbotAPI.getSystemInfo();
    }
    // Masaüstü köprüsü yok: gerçek değerler bilinmiyor, uydurma veri döndürme.
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const platform = /Windows/i.test(ua) ? 'win32' : /Mac/i.test(ua) ? 'darwin' : /Linux|X11/i.test(ua) ? 'linux' : 'unknown';
    return {
      success: false,
      platform,
      release: '',
      arch: '',
      hostname: '',
      username: '',
      homedir: '',
      totalMemMb: 0,
      freeMemMb: 0,
      uptimeHours: '0',
      error: 'Sistem bilgisi yalnızca masaüstü uygulamasında kullanılabilir.'
    };
  }

  public static async getLocale(): Promise<string> {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.getLocale) {
      try {
        return await window.bulutbotAPI.getLocale();
      } catch (err) {
        console.warn('Electron getLocale failed, falling back to navigator:', err);
      }
    }
    return typeof navigator !== 'undefined' ? navigator.language : 'tr-TR';
  }

  public static async windowMinimize(): Promise<void> {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowMinimize) {
      await window.bulutbotAPI.windowMinimize();
    }
  }

  public static async windowMaximize(): Promise<void> {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowMaximize) {
      await window.bulutbotAPI.windowMaximize();
    }
  }

  public static async windowClose(): Promise<void> {
    if (typeof window !== 'undefined' && window.bulutbotAPI?.windowClose) {
      await window.bulutbotAPI.windowClose();
    }
  }
}
