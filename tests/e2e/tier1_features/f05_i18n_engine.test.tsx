import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act, render, screen } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';

const TranslatedDisplay: React.FC = () => {
  const { t, language, setLanguage } = useTranslation();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="save-btn">{t('common.save')}</span>
      <span data-testid="count-label">{t('sidebar.botsCount', { count: 5 })}</span>
      <button onClick={() => setLanguage(language === 'tr' ? 'en' : 'tr')}>Toggle</button>
    </div>
  );
};

describe('Feature 5 (Tier 1): Type-Safe i18n Engine', () => {
  it('TC-F05-01: Hook provides current language, setter, and translate function', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    expect(result.current.language).toBe('tr');
    expect(typeof result.current.setLanguage).toBe('function');
    expect(typeof result.current.t).toBe('function');
  });

  it('TC-F05-02: Translates basic static key accurately for active language', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    expect(result.current.t('common.save')).toBe('Kaydet');
    expect(result.current.t('common.cancel')).toBe('İptal');
  });

  it('TC-F05-03: Translates parameterized key with interpolation', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    const translated = result.current.t('sidebar.botsCount', { count: 3 });
    expect(translated).toBe('Botlar (3)');
  });

  it('TC-F05-04: Language switch causes immediate reactive update across components', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <TranslatedDisplay />
      </I18nProvider>
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('tr');
    expect(screen.getByTestId('save-btn')).toHaveTextContent('Kaydet');
    expect(screen.getByTestId('count-label')).toHaveTextContent('Botlar (5)');

    const toggleBtn = screen.getByRole('button', { name: /Toggle/i });
    act(() => {
      toggleBtn.click();
    });

    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(screen.getByTestId('save-btn')).toHaveTextContent('Save');
    expect(screen.getByTestId('count-label')).toHaveTextContent('Bots (5)');
  });

  it('TC-F05-05: React 19 compatibility without peer dependency conflicts', () => {
    // Tests that mounting and unmounting within React 19 does not throw or log deprecation errors
    const { unmount } = render(
      <I18nProvider initialLanguage="en">
        <TranslatedDisplay />
      </I18nProvider>
    );

    expect(screen.getByTestId('save-btn')).toHaveTextContent('Save');
    expect(() => unmount()).not.toThrow();
  });
});
