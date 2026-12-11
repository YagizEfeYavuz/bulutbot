import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { resolveInitialLanguage, I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

describe('Feature 7 (Tier 2): OS Locale Auto-Detection Boundary Cases', () => {
  it('TC-B07-01: Empty navigator.language string defaults safely to en', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: '' },
      configurable: true,
      writable: true
    });

    expect(resolveInitialLanguage()).toBe('en');

    Object.defineProperty(window, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true
    });
  });

  it('TC-B07-02: IPC getLocale failure or rejection falls back gracefully', async () => {
    const origGetLocale = window.bulutbotAPI.getLocale;
    window.bulutbotAPI.getLocale = vi.fn().mockRejectedValue(new Error('IPC Bridge Offline'));

    const fallbackLocale = await SystemService.getLocale();
    expect(fallbackLocale.toLowerCase()).toMatch(/^en|^tr/);

    window.bulutbotAPI.getLocale = origGetLocale;
  });

  it('TC-B07-03: Mixed-case locale string TR_tr resolves correctly to Turkish', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: 'TR_tr' },
      configurable: true,
      writable: true
    });

    expect(resolveInitialLanguage()).toBe('tr');

    Object.defineProperty(window, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true
    });
  });

  it('TC-B07-04: Ambiguous language subtag trc does not falsely map to Turkish', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: 'trc' },
      configurable: true,
      writable: true
    });

    expect(resolveInitialLanguage()).toBe('en');

    Object.defineProperty(window, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true
    });
  });

  it('TC-B07-05: Explicit user preference in storage overrides OS locale detection', () => {
    mockStorage.setItem('bulutbot_language', 'en');
    mockIpc.setLocale('tr-TR');

    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider>{children}</I18nProvider>
    });

    expect(result.current.language).toBe('en');
  });
});
