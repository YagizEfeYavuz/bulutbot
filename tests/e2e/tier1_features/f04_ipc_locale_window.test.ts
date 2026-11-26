import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { mockIpc } from '../harness/mockIpc';

describe('Feature 4 (Tier 1): IPC Locale & Window APIs', () => {
  it('TC-F04-01: Preload script exposes getLocale method in farebotAPI', () => {
    const preloadPath = path.resolve(process.cwd(), 'electron/preload.cjs');
    expect(fs.existsSync(preloadPath)).toBe(true);
    const content = fs.readFileSync(preloadPath, 'utf-8');
    expect(content).toContain("getLocale: () => ipcRenderer.invoke('get-locale')");

    expect(window.farebotAPI).toBeDefined();
    expect(typeof window.farebotAPI.getLocale).toBe('function');
  });

  it('TC-F04-02: Preload script exposes windowMinimize method in farebotAPI', () => {
    const preloadPath = path.resolve(process.cwd(), 'electron/preload.cjs');
    const content = fs.readFileSync(preloadPath, 'utf-8');
    expect(content).toContain("windowMinimize: () => ipcRenderer.invoke('window-minimize')");

    expect(typeof window.farebotAPI.windowMinimize).toBe('function');
  });

  it('TC-F04-03: Preload script exposes windowMaximize method in farebotAPI', () => {
    const preloadPath = path.resolve(process.cwd(), 'electron/preload.cjs');
    const content = fs.readFileSync(preloadPath, 'utf-8');
    expect(content).toContain("windowMaximize: () => ipcRenderer.invoke('window-maximize')");

    expect(typeof window.farebotAPI.windowMaximize).toBe('function');
  });

  it('TC-F04-04: Preload script exposes windowClose method in farebotAPI', () => {
    const preloadPath = path.resolve(process.cwd(), 'electron/preload.cjs');
    const content = fs.readFileSync(preloadPath, 'utf-8');
    expect(content).toContain("windowClose: () => ipcRenderer.invoke('window-close')");

    expect(typeof window.farebotAPI.windowClose).toBe('function');
  });

  it('TC-F04-05: Bridge methods invoke and resolve properly', async () => {
    mockIpc.setLocale('tr-TR');

    const locale = await window.farebotAPI.getLocale();
    expect(locale).toBe('tr-TR');

    await window.farebotAPI.windowMinimize();
    expect(mockIpc.getWindowState().isMinimized).toBe(true);

    await window.farebotAPI.windowMaximize();
    expect(mockIpc.getWindowState().isMaximized).toBe(true);

    await window.farebotAPI.windowClose();
    expect(mockIpc.getWindowState().isClosed).toBe(true);
  });
});
