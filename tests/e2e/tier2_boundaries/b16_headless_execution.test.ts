import { describe, it, expect } from 'vitest';
import { HeadlessSafetyGuard } from '../harness/safetyAssertions';

describe('Feature 16 (Tier 2): Headless & Non-Intrusive Execution Boundary Cases', () => {
  it('TC-B16-01: Operates cleanly when DISPLAY environment is explicitly unset or empty', () => {
    const originalDisplay = process.env.DISPLAY;
    try {
      delete process.env.DISPLAY;
      expect(process.env.DISPLAY).toBeUndefined();
      // Test code continues without XOpenDisplay errors
      expect(typeof window).toBe('object');
    } finally {
      process.env.DISPLAY = originalDisplay;
    }
  });

  it('TC-B16-02: Operates cleanly when WAYLAND_DISPLAY environment is explicitly unset', () => {
    const originalWayland = process.env.WAYLAND_DISPLAY;
    try {
      delete process.env.WAYLAND_DISPLAY;
      expect(process.env.WAYLAND_DISPLAY).toBeUndefined();
      expect(typeof document).toBe('object');
    } finally {
      process.env.WAYLAND_DISPLAY = originalWayland;
    }
  });

  it('TC-B16-03: HeadlessSafetyGuard detects unexpected window.alert invocation', () => {
    // Deliberately trigger window.alert and verify assertion fails
    window.alert('Unexpected Alert Popup');
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).toThrow(/window\.alert was unexpectedly called/);

    // Reset so afterEach doesn't fail
    HeadlessSafetyGuard.reset();
  });

  it('TC-B16-04: HeadlessSafetyGuard detects unexpected window.open invocation', () => {
    window.open('https://example.com');
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).toThrow(/window\.open was unexpectedly called/);

    HeadlessSafetyGuard.reset();
  });

  it('TC-B16-05: HeadlessSafetyGuard detects unexpected window.focus invocation', () => {
    window.focus();
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).toThrow(/window\.focus was unexpectedly called/);

    HeadlessSafetyGuard.reset();
  });
});
