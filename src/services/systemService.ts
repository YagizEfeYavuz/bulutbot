// Frontend System API Service (Electron IPC Wrapper)
import { FarebotAPI, BulutbotAPI, SystemInfo } from '../types';

declare global {
  interface Window {
    farebotAPI?: FarebotAPI;
    bulutbotAPI?: BulutbotAPI;
  }
}

export class SystemService {
  public static isSafeCommand(cmd: string): { safe: boolean; reason?: string } {
    if (!cmd || !cmd.trim()) return { safe: false, reason: 'Komut boş olamaz.' };
    const normalized = cmd.trim();
    const patterns = [
      /\brm\s+-[a-zA-Z]*[rfRF][a-zA-Z]*\s+(\/|~|\*|\$HOME|--no-preserve-root)(\s|$|\*)/,
      /\brm\s+.*--no-preserve-root\b/,
      /\bmkfs(\.[a-z0-9]+)?\b/,
      /\bdd\s+if=.*of=\/dev\/(sd[a-z]|nvme[0-9]n[0-9]|hd[a-z])\b/,
      /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
      /\b(chmod|chown)\s+-[rR]\s+(777|000)\s+(\/|~|\$HOME)(\s|$)/,
      /\b(shutdown|reboot|poweroff)\b|\binit\s+0\b/,
      />\s*\/dev\/(sd[a-z]|nvme[0-9]n[0-9])\b/,
      /\bdel\s+\/[fF]\s+\/[sS]\s+[cC]:\\/i,
      /\bformat\s+[c-zC-Z]:/i,
      /\b(Remove-Item|rmdir)\s+-[rR]ecurse\s+[cC]:\\/i
    ];

    for (const pattern of patterns) {
      if (pattern.test(normalized)) {
        return {
          safe: false,
          reason: `Güvenlik İhlali: Komut sistem güvenliğini riske atacak zararlı bir işlem içeriyor (${normalized}).`
        };
      }
    }
    return { safe: true };
  }

  public static isAvailable(): boolean {
    return typeof window !== 'undefined' && !!window.farebotAPI?.execCommand;
  }

  public static async execCommand(
    command: string,
    cwd?: string
  ): Promise<{ success: boolean; stdout: string; stderr: string; code: number }> {
    const safety = this.isSafeCommand(command);
    if (!safety.safe) {
      return {
        success: false,
        code: -1,
        stdout: '',
        stderr: safety.reason || 'Güvenlik engeli: Bu komut engellendi.'
      };
    }

    if (this.isAvailable()) {
      try {
        const res = await window.farebotAPI!.execCommand(command, cwd);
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

    // Web / Tarayıcı ortamı simülasyonu
    return {
      success: true,
      code: 0,
      stdout: `[Web Simülasyonu]: "${command}" komutu başarıyla yürütüldü.`,
      stderr: ''
    };
  }

  public static async getSystemInfo(): Promise<SystemInfo> {
    if (this.isAvailable() && window.farebotAPI?.getSystemInfo) {
      return await window.farebotAPI.getSystemInfo();
    }
    return {
      success: true,
      platform: 'linux',
      release: '6.x',
      arch: 'x64',
      hostname: 'archlinux',
      username: 'Kullanıcı',
      homedir: '~',
      totalMemMb: 16384,
      freeMemMb: 8192,
      uptimeHours: '5.2'
    };
  }

  public static async getLocale(): Promise<string> {
    if (typeof window !== 'undefined' && window.farebotAPI?.getLocale) {
      try {
        return await window.farebotAPI.getLocale();
      } catch (err) {
        console.warn('Electron getLocale failed, falling back to navigator:', err);
      }
    }
    return typeof navigator !== 'undefined' ? navigator.language : 'tr-TR';
  }

  public static async windowMinimize(): Promise<void> {
    if (typeof window !== 'undefined' && window.farebotAPI?.windowMinimize) {
      await window.farebotAPI.windowMinimize();
    }
  }

  public static async windowMaximize(): Promise<void> {
    if (typeof window !== 'undefined' && window.farebotAPI?.windowMaximize) {
      await window.farebotAPI.windowMaximize();
    }
  }

  public static async windowClose(): Promise<void> {
    if (typeof window !== 'undefined' && window.farebotAPI?.windowClose) {
      await window.farebotAPI.windowClose();
    }
  }
}
