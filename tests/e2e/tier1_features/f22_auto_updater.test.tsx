import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../../../src/i18n/I18nContext';
import { SettingsModal } from '../../../src/components/SettingsModal';
import { loadMainProcess } from '../harness/loadMainProcess';

describe('Feature 22 (Tier 1): Electron Auto-Updater Integration', () => {
  afterEach(() => {
    delete (window as any).bulutbotAPI;
    vi.restoreAllMocks();
  });

  it('TC-F22-01: electron-builder.json defines GitHub publish configuration', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'electron-builder.json'), 'utf-8');
    const cfg = JSON.parse(raw);
    expect(Array.isArray(cfg.publish)).toBe(true);
    expect(cfg.publish[0]).toMatchObject({
      provider: 'github',
      owner: 'YagizEfeYavuz',
      repo: 'bulutbot'
    });
  });

  it('TC-F22-02: real main.cjs updater IPC: disabled in dev, wired to events when packaged', async () => {
    const dev = loadMainProcess();
    try {
      const res = await dev.invoke('check-for-updates');
      expect(res.success).toBe(false); // electron-updater yok
    } finally {
      dev.dispose();
    }

    const handlers: Record<string, Function> = {};
    const updater: any = {
      on: (evt: string, fn: Function) => (handlers[evt] = fn),
      checkForUpdates: vi.fn().mockResolvedValue({ updateInfo: { version: '1.2.0' } }),
      downloadUpdate: vi.fn().mockResolvedValue(undefined),
      quitAndInstall: vi.fn()
    };
    const unpackaged = loadMainProcess({ updater, packaged: false });
    try {
      const res = await unpackaged.invoke('check-for-updates');
      expect(res).toMatchObject({ success: false, devMode: true });
      expect(updater.checkForUpdates).not.toHaveBeenCalled();
    } finally {
      unpackaged.dispose();
    }

    const packaged = loadMainProcess({ updater, packaged: true, ready: true });
    try {
      await new Promise((r) => setTimeout(r, 0)); // whenReady().then(createWindow)
      expect(await packaged.invoke('check-for-updates')).toEqual({ success: true, version: '1.2.0' });
      expect(await packaged.invoke('download-update')).toEqual({ success: true });
      expect(await packaged.invoke('install-update')).toEqual({ success: true });
      expect(updater.quitAndInstall).toHaveBeenCalledTimes(1);
      expect(updater.quitAndInstall).toHaveBeenCalledWith(true, true); // sessiz kur + yeniden aç

      handlers['download-progress']({ percent: 41.6 });
      handlers['update-downloaded']({ version: '1.2.0' });
      const sent = packaged.createdWindows[0].sent.map((m: any) => m.payload);
      expect(sent).toContainEqual({ status: 'downloading', percent: 42 });
      expect(sent).toContainEqual({ status: 'downloaded', version: '1.2.0' });
    } finally {
      packaged.dispose();
    }
  });

  it('TC-F22-02b: packaged app checks for updates by itself shortly after start; dev builds never do', async () => {
    vi.useFakeTimers();
    try {
      const mk = () => ({
        on: () => {},
        checkForUpdates: vi.fn().mockResolvedValue({ updateInfo: { version: '9.9.9' } }),
        downloadUpdate: vi.fn(),
        quitAndInstall: vi.fn()
      });

      const devUpdater = mk();
      const dev = loadMainProcess({ updater: devUpdater, packaged: false, ready: true });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(devUpdater.checkForUpdates).not.toHaveBeenCalled();
      dev.dispose();

      const prodUpdater = mk();
      const prod = loadMainProcess({ updater: prodUpdater, packaged: true, ready: true });
      await vi.advanceTimersByTimeAsync(1_000);
      expect(prodUpdater.checkForUpdates).not.toHaveBeenCalled(); // pencere açılırken beklenir
      await vi.advanceTimersByTimeAsync(10_000);
      expect(prodUpdater.checkForUpdates).toHaveBeenCalledTimes(1);
      prod.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('TC-F22-03: SettingsModal renders update controls and triggers checkForUpdates / downloadUpdate / installUpdate', async () => {
    let statusCb: ((payload: any) => void) | null = null;
    const checkForUpdates = vi.fn().mockResolvedValue({ success: true, version: '1.1.0' });
    const downloadUpdate = vi.fn().mockResolvedValue({ success: true });
    const installUpdate = vi.fn().mockResolvedValue({ success: true });

    (window as any).bulutbotAPI = {
      version: '1.0.0',
      checkForUpdates,
      downloadUpdate,
      installUpdate,
      onUpdateStatus: (cb: any) => {
        statusCb = cb;
        return () => {};
      }
    };

    render(
      <I18nProvider>
        <SettingsModal
          isOpen={true}
          apiKeys={[]}
          onClose={() => {}}
          onAddKey={() => {}}
          onDeleteKey={() => {}}
        />
      </I18nProvider>
    );

    const checkBtn = screen.getByRole('button', { name: /Güncellemeleri Denetle|Check for Updates/i });
    fireEvent.click(checkBtn);
    await waitFor(() => expect(checkForUpdates).toHaveBeenCalledTimes(1));

    statusCb?.({ status: 'available', version: '1.1.0' });
    const dlBtn = await screen.findByRole('button', { name: /Güncellemeyi İndir|Download Update/i });
    fireEvent.click(dlBtn);
    await waitFor(() => expect(downloadUpdate).toHaveBeenCalledTimes(1));

    statusCb?.({ status: 'downloaded', version: '1.1.0' });
    const installBtn = await screen.findByRole('button', { name: /Yeniden Başlat ve Kur|Restart & Install/i });
    fireEvent.click(installBtn);
    expect(installUpdate).toHaveBeenCalledTimes(1);
  });
});
