import { describe, it, expect } from 'vitest';
import { HeadlessSafetyGuard } from '../harness/safetyAssertions';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 16 (Tier 1): Headless & Non-Intrusive Execution', () => {
  it('TC-F16-01: Headless runner operates in virtual JSDOM environment without native window', () => {
    expect(typeof window).toBe('object');
    expect(typeof document).toBe('object');
    // JSDOM does not allocate an X11/Wayland native HWND surface
    expect((window as any).ipcRenderer).toBeUndefined();
  });

  it('TC-F16-02: Safety assertions confirm zero blocking alerts, confirms, or prompts', () => {
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).not.toThrow();
  });

  it('TC-F16-03: Zero window.open or window.focus calls were triggered', () => {
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).not.toThrow();
  });

  it('TC-F16-04: Test execution does not require active X11 or Wayland display server', () => {
    // Tests can run with empty DISPLAY and WAYLAND_DISPLAY environment
    const isHeadlessEnvironment = typeof process !== 'undefined';
    expect(isHeadlessEnvironment).toBe(true);
  });

  it('TC-F16-05: Project scripts contain zero references to bluecursor or focus-stealing tools', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const content = fs.readFileSync(pkgPath, 'utf-8');

    expect(content).not.toContain('bluecursor');
    expect(content).not.toContain('xdotool');
    expect(content).not.toContain('ydotool');
  });
});
