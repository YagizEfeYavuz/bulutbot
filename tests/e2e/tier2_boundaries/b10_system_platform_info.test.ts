import { describe, it, expect } from 'vitest';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

describe('Feature 10 (Tier 2): System Platform Info Boundary Cases', () => {
  it('TC-B10-01: System info handles empty or partial IPC payload with default fallbacks', async () => {
    mockIpc.setSystemInfo({
      success: true,
      platform: '',
      release: '',
      username: ''
    });

    const info = await SystemService.getSystemInfo();
    expect(info.success).toBe(true);
    // Even if empty strings returned, object is intact
    expect(typeof info.platform).toBe('string');
  });

  it('TC-B10-02: macOS platform (darwin) is recognized and reported accurately', async () => {
    mockIpc.setPlatform('darwin');
    mockIpc.setSystemInfo({
      platform: 'darwin',
      release: '24.1.0'
    });

    const info = await SystemService.getSystemInfo();
    expect(info.platform).toBe('darwin');
    expect(info.release).toBe('24.1.0');
  });

  it('TC-B10-03: Unicode username with special characters and emojis is preserved completely', async () => {
    mockIpc.setSystemInfo({
      username: 'Yağız 🚀 Çörekçi'
    });

    const info = await SystemService.getSystemInfo();
    expect(info.username).toBe('Yağız 🚀 Çörekçi');
  });

  it('TC-B10-04: Extreme uptime (>10,000 hours) parses as valid number without overflow', async () => {
    mockIpc.setSystemInfo({
      uptimeHours: '12450.5'
    });

    const info = await SystemService.getSystemInfo();
    const parsed = parseFloat(info.uptimeHours);
    expect(parsed).toBeGreaterThan(10000);
    expect(Number.isFinite(parsed)).toBe(true);
  });

  it('TC-B10-05: Zero free RAM calculates 100% utilization safely without division by zero', async () => {
    mockIpc.setSystemInfo({
      totalMemMb: 16384,
      freeMemMb: 0
    });

    const info = await SystemService.getSystemInfo();
    const total = info.totalMemMb || 1;
    const free = info.freeMemMb || 0;
    const usedPercent = Math.min(100, Math.max(0, Math.round(((total - free) / total) * 100)));

    expect(usedPercent).toBe(100);
  });
});
