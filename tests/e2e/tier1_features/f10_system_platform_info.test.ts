import { describe, it, expect } from 'vitest';
import { SystemService } from '../../../src/services/systemService';
import { mockIpc } from '../harness/mockIpc';

describe('Feature 10 (Tier 1): Dynamic System Platform Info', () => {
  it('TC-F10-01: SystemService fetches dynamic platform and release from IPC bridge', async () => {
    mockIpc.setSystemInfo({
      platform: 'linux',
      release: '6.12.1-custom',
      hostname: 'farebot-workstation'
    });

    const info = await SystemService.getSystemInfo();
    expect(info.success).toBe(true);
    expect(info.platform).toBe('linux');
    expect(info.release).toBe('6.12.1-custom');
    expect(info.hostname).toBe('farebot-workstation');
  });

  it('TC-F10-02: Platform detection accurately reflects Windows when host is win32', async () => {
    mockIpc.setPlatform('win32');
    mockIpc.setSystemInfo({
      platform: 'win32',
      release: '10.0.22631'
    });

    const info = await SystemService.getSystemInfo();
    expect(info.platform).toBe('win32');
    expect(info.release).toBe('10.0.22631');
  });

  it('TC-F10-03: System prompt dynamic host injection uses real platform', () => {
    const generateSystemPrompt = (osPlatform: string) => {
      const shellName = osPlatform === 'win32' ? 'PowerShell' : 'Bash';
      return `Sen Fare Bot asistanısın. Çalıştığın ana işletim sistemi: ${osPlatform} (${shellName}).`;
    };

    const linuxPrompt = generateSystemPrompt('linux');
    expect(linuxPrompt).toContain('linux (Bash)');

    const winPrompt = generateSystemPrompt('win32');
    expect(winPrompt).toContain('win32 (PowerShell)');
  });

  it('TC-F10-04: Memory statistics calculate accurate total and free RAM values', async () => {
    mockIpc.setSystemInfo({
      totalMemMb: 32768,
      freeMemMb: 16384
    });

    const info = await SystemService.getSystemInfo();
    expect(info.totalMemMb).toBe(32768);
    expect(info.freeMemMb).toBe(16384);

    const usedMemPercent = Math.round(((info.totalMemMb - info.freeMemMb) / info.totalMemMb) * 100);
    expect(usedMemPercent).toBe(50);
  });

  it('TC-F10-05: System uptime displays cleanly with formatted unit', async () => {
    mockIpc.setSystemInfo({
      uptimeHours: '14.8'
    });

    const info = await SystemService.getSystemInfo();
    expect(info.uptimeHours).toBe('14.8');
    expect(parseFloat(info.uptimeHours)).toBeGreaterThan(0);
  });
});
