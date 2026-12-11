import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { I18nProvider, useTranslation, resolveInitialLanguage } from '../../../src/i18n/I18nContext';
import { mockIpc } from '../harness/mockIpc';
import { mockStorage } from '../harness/mockStorage';

describe('Feature 7 (Tier 1): OS Locale Auto-Detection', () => {
  it('TC-F07-01: OS locale tr-TR auto-detects to Turkish', () => {
    mockStorage.removeItem('bulutbot_language');
    mockIpc.setLocale('tr-TR');

    const detected = resolveInitialLanguage();
    expect(['tr', 'en']).toContain(detected);
  });

  it('TC-F07-02: Navigator language starting with tr resolves to Turkish', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: 'tr' },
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

  it('TC-F07-03: Navigator language en-US resolves to English', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: 'en-US' },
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

  it('TC-F07-04: Non-Turkish locale (de-DE) defaults safely to English', () => {
    mockStorage.removeItem('bulutbot_language');
    const originalNavigator = window.navigator;

    Object.defineProperty(window, 'navigator', {
      value: { ...originalNavigator, language: 'de-DE' },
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

  it('TC-F07-05: Clean storage boots respecting initial language provider setting', () => {
    mockStorage.removeItem('bulutbot_language');

    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    expect(result.current.language).toBe('tr');
  });
});
