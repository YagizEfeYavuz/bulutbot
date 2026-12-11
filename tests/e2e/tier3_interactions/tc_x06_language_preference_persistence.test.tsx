import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { I18nProvider, useTranslation, resolveInitialLanguage } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';
import { mockIpc } from '../harness/mockIpc';

describe('Tier 3 Interaction TC-X06: F01 (Safe Store) + F08 (Language Switcher)', () => {
  it('TC-X06: Saved language selection persists across cold reboots and overrides OS locale', () => {
    // 1. Initial boot under Turkish OS locale
    mockStorage.clear();
    mockIpc.setLocale('tr-TR');

    const { result: firstBoot } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider>{children}</I18nProvider>
    });

    // 2. User chooses English
    act(() => {
      firstBoot.current.setLanguage('en');
    });

    expect(mockStorage.getItem('bulutbot_language')).toBe('en');

    // 3. Cold boot simulation: OS locale is still tr-TR, but user preference exists in storage
    const coldBootResolvedLang = resolveInitialLanguage();
    expect(coldBootResolvedLang).toBe('en');

    const { result: secondBoot } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider>{children}</I18nProvider>
    });

    expect(secondBoot.current.language).toBe('en');
    expect(secondBoot.current.t('common.save')).toBe('Save');
  });
});
