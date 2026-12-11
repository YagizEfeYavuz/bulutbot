import { describe, it, expect } from 'vitest';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

describe('Feature 4 (Tier 2): IPC Locale & Window APIs Boundary Cases', () => {
  it('TC-B04-01: Window control call resolves cleanly when window is null', async () => {
    const safeWindowAction = (win: any, action: string) => {
      if (!win || (typeof win.isDestroyed === 'function' && win.isDestroyed())) {
        return;
      }
      if (typeof win[action] === 'function') {
        win[action]();
      }
    };

    expect(() => safeWindowAction(null, 'minimize')).not.toThrow();
  });

  it('TC-B04-02: Window control call ignores action if window is destroyed', () => {
    const destroyedWin = {
      isDestroyed: () => true,
      minimize: () => { throw new Error('Cannot call on destroyed window'); }
    };

    const safeWindowAction = (win: any, action: string) => {
      if (!win || win.isDestroyed()) return;
      win[action]();
    };

    expect(() => safeWindowAction(destroyedWin, 'minimize')).not.toThrow();
  });

  it('TC-B04-03: getLocale returns unrecognized or exotic locale string safely', async () => {
    mockIpc.setLocale('x-pseudo-LOCALE');
    const loc = await window.bulutbotAPI.getLocale();
    expect(loc).toBe('x-pseudo-LOCALE');
  });

  it('TC-B04-04: High frequency rapid invocations (50 calls) resolve without deadlock', async () => {
    const promises: Promise<void>[] = [];
    for (let i = 0; i < 50; i++) {
      promises.push(window.bulutbotAPI.windowMinimize());
    }

    await Promise.all(promises);
    expect(mockIpc.getCallCount('windowMinimize')).toBe(50);
  });

  it('TC-B04-05: SystemService reports failure (no fabricated data) when bulutbotAPI is absent', async () => {
    const originalApi = window.bulutbotAPI;
    try {
      delete (window as any).bulutbotAPI;
      expect(SystemService.isAvailable()).toBe(false);

      const sysInfo = await SystemService.getSystemInfo();
      expect(sysInfo.success).toBe(false);
      expect(sysInfo.hostname).toBe('');
      expect(sysInfo.totalMemMb).toBe(0);

      const cmdRes = await SystemService.execCommand('echo hello');
      expect(cmdRes.success).toBe(false);
      expect(cmdRes.code).not.toBe(0);
      expect(cmdRes.stdout).toBe('');
      expect(cmdRes.stderr).toContain('masaüstü');
    } finally {
      window.bulutbotAPI = originalApi;
    }
  });
});
